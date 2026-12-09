//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_action_dto.g.dart';

/// UpdateActionDto
///
/// Properties:
/// * [actionType] - Type of action
/// * [description] - Action description
/// * [notes] - Additional notes
@BuiltValue()
abstract class UpdateActionDto
    implements Built<UpdateActionDto, UpdateActionDtoBuilder> {
  /// Type of action
  @BuiltValueField(wireName: r'action_type')
  String? get actionType;

  /// Action description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateActionDto._();

  factory UpdateActionDto([void updates(UpdateActionDtoBuilder b)]) =
      _$UpdateActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateActionDto> get serializer =>
      _$UpdateActionDtoSerializer();
}

class _$UpdateActionDtoSerializer
    implements PrimitiveSerializer<UpdateActionDto> {
  @override
  final Iterable<Type> types = const [UpdateActionDto, _$UpdateActionDto];

  @override
  final String wireName = r'UpdateActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.actionType != null) {
      yield r'action_type';
      yield serializers.serialize(
        object.actionType,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actionType = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateActionDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
