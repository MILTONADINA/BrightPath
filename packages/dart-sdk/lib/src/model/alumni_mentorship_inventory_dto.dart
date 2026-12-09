//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_inventory_dto.g.dart';

/// AlumniMentorshipInventoryDto
///
/// Properties:
/// * [intentId]
/// * [purpose]
/// * [measureKinds]
/// * [denominatorRule]
/// * [nonresponseRule]
/// * [retentionRule]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class AlumniMentorshipInventoryDto
    implements
        Built<
          AlumniMentorshipInventoryDto,
          AlumniMentorshipInventoryDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'measure_kinds')
  BuiltList<AlumniMentorshipInventoryDtoMeasureKindsEnum> get measureKinds;
  // enum measureKindsEnum {  CONNECTION,  MEETING,  FEEDBACK,  OUTCOME,  };

  @BuiltValueField(wireName: r'denominator_rule')
  String get denominatorRule;

  @BuiltValueField(wireName: r'nonresponse_rule')
  String get nonresponseRule;

  @BuiltValueField(wireName: r'retention_rule')
  String get retentionRule;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  AlumniMentorshipInventoryDto._();

  factory AlumniMentorshipInventoryDto([
    void updates(AlumniMentorshipInventoryDtoBuilder b),
  ]) = _$AlumniMentorshipInventoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipInventoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipInventoryDto> get serializer =>
      _$AlumniMentorshipInventoryDtoSerializer();
}

class _$AlumniMentorshipInventoryDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipInventoryDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipInventoryDto,
    _$AlumniMentorshipInventoryDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipInventoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipInventoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'measure_kinds';
    yield serializers.serialize(
      object.measureKinds,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniMentorshipInventoryDtoMeasureKindsEnum),
      ]),
    );
    yield r'denominator_rule';
    yield serializers.serialize(
      object.denominatorRule,
      specifiedType: const FullType(String),
    );
    yield r'nonresponse_rule';
    yield serializers.serialize(
      object.nonresponseRule,
      specifiedType: const FullType(String),
    );
    yield r'retention_rule';
    yield serializers.serialize(
      object.retentionRule,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipInventoryDto object, {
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
    required AlumniMentorshipInventoryDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'measure_kinds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniMentorshipInventoryDtoMeasureKindsEnum),
                    ]),
                  )
                  as BuiltList<AlumniMentorshipInventoryDtoMeasureKindsEnum>;
          result.measureKinds.replace(valueDes);
          break;
        case r'denominator_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.denominatorRule = valueDes;
          break;
        case r'nonresponse_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nonresponseRule = valueDes;
          break;
        case r'retention_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retentionRule = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipInventoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipInventoryDtoBuilder();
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

class AlumniMentorshipInventoryDtoMeasureKindsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONNECTION')
  static const AlumniMentorshipInventoryDtoMeasureKindsEnum CONNECTION =
      _$alumniMentorshipInventoryDtoMeasureKindsEnum_CONNECTION;
  @BuiltValueEnumConst(wireName: r'MEETING')
  static const AlumniMentorshipInventoryDtoMeasureKindsEnum MEETING =
      _$alumniMentorshipInventoryDtoMeasureKindsEnum_MEETING;
  @BuiltValueEnumConst(wireName: r'FEEDBACK')
  static const AlumniMentorshipInventoryDtoMeasureKindsEnum FEEDBACK =
      _$alumniMentorshipInventoryDtoMeasureKindsEnum_FEEDBACK;
  @BuiltValueEnumConst(wireName: r'OUTCOME')
  static const AlumniMentorshipInventoryDtoMeasureKindsEnum OUTCOME =
      _$alumniMentorshipInventoryDtoMeasureKindsEnum_OUTCOME;

  static Serializer<AlumniMentorshipInventoryDtoMeasureKindsEnum>
  get serializer => _$alumniMentorshipInventoryDtoMeasureKindsEnumSerializer;

  const AlumniMentorshipInventoryDtoMeasureKindsEnum._(String name)
    : super(name);

  static BuiltSet<AlumniMentorshipInventoryDtoMeasureKindsEnum> get values =>
      _$alumniMentorshipInventoryDtoMeasureKindsEnumValues;
  static AlumniMentorshipInventoryDtoMeasureKindsEnum valueOf(String name) =>
      _$alumniMentorshipInventoryDtoMeasureKindsEnumValueOf(name);
}
