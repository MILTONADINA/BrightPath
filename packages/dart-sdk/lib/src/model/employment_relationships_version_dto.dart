//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_version_dto.g.dart';

/// EmploymentRelationshipsVersionDto
///
/// Properties:
/// * [proofClass]
/// * [proofIssuer] - Who issued the proof
/// * [proofDate] - Proof date (YYYY-MM-DD)
/// * [intentId]
/// * [expectedVersion] - Version the actor last read
/// * [effectiveFrom] - Start date of this version (YYYY-MM-DD)
/// * [effectiveTo] - End date, exclusive (YYYY-MM-DD)
/// * [termsRef]
/// * [reason] - Why the terms changed
@BuiltValue()
abstract class EmploymentRelationshipsVersionDto
    implements
        Built<
          EmploymentRelationshipsVersionDto,
          EmploymentRelationshipsVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'proof_class')
  EmploymentRelationshipsVersionDtoProofClassEnum get proofClass;
  // enum proofClassEnum {  paper_held_by_school,  };

  /// Who issued the proof
  @BuiltValueField(wireName: r'proof_issuer')
  String get proofIssuer;

  /// Proof date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'proof_date')
  String get proofDate;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the actor last read
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Start date of this version (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// End date, exclusive (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'terms_ref')
  String? get termsRef;

  /// Why the terms changed
  @BuiltValueField(wireName: r'reason')
  String get reason;

  EmploymentRelationshipsVersionDto._();

  factory EmploymentRelationshipsVersionDto([
    void updates(EmploymentRelationshipsVersionDtoBuilder b),
  ]) = _$EmploymentRelationshipsVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsVersionDto> get serializer =>
      _$EmploymentRelationshipsVersionDtoSerializer();
}

class _$EmploymentRelationshipsVersionDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsVersionDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsVersionDto,
    _$EmploymentRelationshipsVersionDto,
  ];

  @override
  final String wireName = r'EmploymentRelationshipsVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'proof_class';
    yield serializers.serialize(
      object.proofClass,
      specifiedType: const FullType(
        EmploymentRelationshipsVersionDtoProofClassEnum,
      ),
    );
    yield r'proof_issuer';
    yield serializers.serialize(
      object.proofIssuer,
      specifiedType: const FullType(String),
    );
    yield r'proof_date';
    yield serializers.serialize(
      object.proofDate,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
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
    if (object.termsRef != null) {
      yield r'terms_ref';
      yield serializers.serialize(
        object.termsRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsVersionDto object, {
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
    required EmploymentRelationshipsVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'proof_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRelationshipsVersionDtoProofClassEnum,
                    ),
                  )
                  as EmploymentRelationshipsVersionDtoProofClassEnum;
          result.proofClass = valueDes;
          break;
        case r'proof_issuer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proofIssuer = valueDes;
          break;
        case r'proof_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proofDate = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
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
        case r'terms_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsRef = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsVersionDtoBuilder();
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

class EmploymentRelationshipsVersionDtoProofClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'paper_held_by_school')
  static const EmploymentRelationshipsVersionDtoProofClassEnum
  paperHeldBySchool =
      _$employmentRelationshipsVersionDtoProofClassEnum_paperHeldBySchool;

  static Serializer<EmploymentRelationshipsVersionDtoProofClassEnum>
  get serializer => _$employmentRelationshipsVersionDtoProofClassEnumSerializer;

  const EmploymentRelationshipsVersionDtoProofClassEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentRelationshipsVersionDtoProofClassEnum> get values =>
      _$employmentRelationshipsVersionDtoProofClassEnumValues;
  static EmploymentRelationshipsVersionDtoProofClassEnum valueOf(String name) =>
      _$employmentRelationshipsVersionDtoProofClassEnumValueOf(name);
}
