//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_measure_dto.g.dart';

/// AlumniMentorshipMeasureDto
///
/// Properties:
/// * [intentId]
/// * [relationshipId]
/// * [kind]
/// * [observed] - Whether the event was observed (false = nonresponse)
/// * [occurredAt]
@BuiltValue()
abstract class AlumniMentorshipMeasureDto
    implements
        Built<AlumniMentorshipMeasureDto, AlumniMentorshipMeasureDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'relationship_id')
  String get relationshipId;

  @BuiltValueField(wireName: r'kind')
  AlumniMentorshipMeasureDtoKindEnum get kind;
  // enum kindEnum {  CONNECTION,  MEETING,  FEEDBACK,  OUTCOME,  };

  /// Whether the event was observed (false = nonresponse)
  @BuiltValueField(wireName: r'observed')
  bool get observed;

  @BuiltValueField(wireName: r'occurred_at')
  String get occurredAt;

  AlumniMentorshipMeasureDto._();

  factory AlumniMentorshipMeasureDto([
    void updates(AlumniMentorshipMeasureDtoBuilder b),
  ]) = _$AlumniMentorshipMeasureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipMeasureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipMeasureDto> get serializer =>
      _$AlumniMentorshipMeasureDtoSerializer();
}

class _$AlumniMentorshipMeasureDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipMeasureDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipMeasureDto,
    _$AlumniMentorshipMeasureDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipMeasureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipMeasureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'relationship_id';
    yield serializers.serialize(
      object.relationshipId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AlumniMentorshipMeasureDtoKindEnum),
    );
    yield r'observed';
    yield serializers.serialize(
      object.observed,
      specifiedType: const FullType(bool),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipMeasureDto object, {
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
    required AlumniMentorshipMeasureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'relationship_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relationshipId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipMeasureDtoKindEnum,
                    ),
                  )
                  as AlumniMentorshipMeasureDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'observed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.observed = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.occurredAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipMeasureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipMeasureDtoBuilder();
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

class AlumniMentorshipMeasureDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONNECTION')
  static const AlumniMentorshipMeasureDtoKindEnum CONNECTION =
      _$alumniMentorshipMeasureDtoKindEnum_CONNECTION;
  @BuiltValueEnumConst(wireName: r'MEETING')
  static const AlumniMentorshipMeasureDtoKindEnum MEETING =
      _$alumniMentorshipMeasureDtoKindEnum_MEETING;
  @BuiltValueEnumConst(wireName: r'FEEDBACK')
  static const AlumniMentorshipMeasureDtoKindEnum FEEDBACK =
      _$alumniMentorshipMeasureDtoKindEnum_FEEDBACK;
  @BuiltValueEnumConst(wireName: r'OUTCOME')
  static const AlumniMentorshipMeasureDtoKindEnum OUTCOME =
      _$alumniMentorshipMeasureDtoKindEnum_OUTCOME;

  static Serializer<AlumniMentorshipMeasureDtoKindEnum> get serializer =>
      _$alumniMentorshipMeasureDtoKindEnumSerializer;

  const AlumniMentorshipMeasureDtoKindEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipMeasureDtoKindEnum> get values =>
      _$alumniMentorshipMeasureDtoKindEnumValues;
  static AlumniMentorshipMeasureDtoKindEnum valueOf(String name) =>
      _$alumniMentorshipMeasureDtoKindEnumValueOf(name);
}
