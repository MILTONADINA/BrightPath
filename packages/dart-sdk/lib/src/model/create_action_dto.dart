//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_action_dto.g.dart';

/// CreateActionDto
///
/// Properties:
/// * [incidentId] - Related incident ID
/// * [actionType] - Type of action
/// * [actionDate] - Action date
/// * [durationDays] - Duration in days
/// * [description] - Action description
/// * [notes] - Additional notes
@BuiltValue()
abstract class CreateActionDto
    implements Built<CreateActionDto, CreateActionDtoBuilder> {
  /// Related incident ID
  @BuiltValueField(wireName: r'incident_id')
  String get incidentId;

  /// Type of action
  @BuiltValueField(wireName: r'action_type')
  String get actionType;

  /// Action date
  @BuiltValueField(wireName: r'action_date')
  String get actionDate;

  /// Duration in days
  @BuiltValueField(wireName: r'duration_days')
  num? get durationDays;

  /// Action description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateActionDto._();

  factory CreateActionDto([void updates(CreateActionDtoBuilder b)]) =
      _$CreateActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateActionDto> get serializer =>
      _$CreateActionDtoSerializer();
}

class _$CreateActionDtoSerializer
    implements PrimitiveSerializer<CreateActionDto> {
  @override
  final Iterable<Type> types = const [CreateActionDto, _$CreateActionDto];

  @override
  final String wireName = r'CreateActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'incident_id';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'action_type';
    yield serializers.serialize(
      object.actionType,
      specifiedType: const FullType(String),
    );
    yield r'action_date';
    yield serializers.serialize(
      object.actionDate,
      specifiedType: const FullType(String),
    );
    if (object.durationDays != null) {
      yield r'duration_days';
      yield serializers.serialize(
        object.durationDays,
        specifiedType: const FullType(num),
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
    CreateActionDto object, {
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
    required CreateActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'action_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actionType = valueDes;
          break;
        case r'action_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actionDate = valueDes;
          break;
        case r'duration_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationDays = valueDes;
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
  CreateActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateActionDtoBuilder();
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
