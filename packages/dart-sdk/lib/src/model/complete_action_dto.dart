//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'complete_action_dto.g.dart';

/// CompleteActionDto
///
/// Properties:
/// * [notes] - Completion notes
@BuiltValue()
abstract class CompleteActionDto
    implements Built<CompleteActionDto, CompleteActionDtoBuilder> {
  /// Completion notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CompleteActionDto._();

  factory CompleteActionDto([void updates(CompleteActionDtoBuilder b)]) =
      _$CompleteActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompleteActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompleteActionDto> get serializer =>
      _$CompleteActionDtoSerializer();
}

class _$CompleteActionDtoSerializer
    implements PrimitiveSerializer<CompleteActionDto> {
  @override
  final Iterable<Type> types = const [CompleteActionDto, _$CompleteActionDto];

  @override
  final String wireName = r'CompleteActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompleteActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    CompleteActionDto object, {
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
    required CompleteActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  CompleteActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompleteActionDtoBuilder();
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
