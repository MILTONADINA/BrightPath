//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_create_dto.g.dart';

/// EmploymentRelationshipsCreateDto
///
/// Properties:
/// * [proofClass]
/// * [proofIssuer] - Who issued the proof
/// * [proofDate] - Proof date (YYYY-MM-DD)
/// * [intentId] - Client intent id; a replay returns the same record
/// * [staffId] - Staff directory record of the employed person
/// * [organizationId] - Exact school (ADR-006 leaf) of the employment
/// * [effectiveFrom] - Start date (YYYY-MM-DD)
/// * [effectiveTo] - End date, exclusive (YYYY-MM-DD)
/// * [termsRef] - Opaque reference to the terms document
@BuiltValue()
abstract class EmploymentRelationshipsCreateDto
    implements
        Built<
          EmploymentRelationshipsCreateDto,
          EmploymentRelationshipsCreateDtoBuilder
        > {
  @BuiltValueField(wireName: r'proof_class')
  EmploymentRelationshipsCreateDtoProofClassEnum get proofClass;
  // enum proofClassEnum {  paper_held_by_school,  };

  /// Who issued the proof
  @BuiltValueField(wireName: r'proof_issuer')
  String get proofIssuer;

  /// Proof date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'proof_date')
  String get proofDate;

  /// Client intent id; a replay returns the same record
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Staff directory record of the employed person
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Exact school (ADR-006 leaf) of the employment
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Start date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// End date, exclusive (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  /// Opaque reference to the terms document
  @BuiltValueField(wireName: r'terms_ref')
  String? get termsRef;

  EmploymentRelationshipsCreateDto._();

  factory EmploymentRelationshipsCreateDto([
    void updates(EmploymentRelationshipsCreateDtoBuilder b),
  ]) = _$EmploymentRelationshipsCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsCreateDto> get serializer =>
      _$EmploymentRelationshipsCreateDtoSerializer();
}

class _$EmploymentRelationshipsCreateDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsCreateDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsCreateDto,
    _$EmploymentRelationshipsCreateDto,
  ];

  @override
  final String wireName = r'EmploymentRelationshipsCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'proof_class';
    yield serializers.serialize(
      object.proofClass,
      specifiedType: const FullType(
        EmploymentRelationshipsCreateDtoProofClassEnum,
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
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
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
    if (object.termsRef != null) {
      yield r'terms_ref';
      yield serializers.serialize(
        object.termsRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsCreateDto object, {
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
    required EmploymentRelationshipsCreateDtoBuilder result,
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
                      EmploymentRelationshipsCreateDtoProofClassEnum,
                    ),
                  )
                  as EmploymentRelationshipsCreateDtoProofClassEnum;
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsCreateDtoBuilder();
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

class EmploymentRelationshipsCreateDtoProofClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'paper_held_by_school')
  static const EmploymentRelationshipsCreateDtoProofClassEnum
  paperHeldBySchool =
      _$employmentRelationshipsCreateDtoProofClassEnum_paperHeldBySchool;

  static Serializer<EmploymentRelationshipsCreateDtoProofClassEnum>
  get serializer => _$employmentRelationshipsCreateDtoProofClassEnumSerializer;

  const EmploymentRelationshipsCreateDtoProofClassEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentRelationshipsCreateDtoProofClassEnum> get values =>
      _$employmentRelationshipsCreateDtoProofClassEnumValues;
  static EmploymentRelationshipsCreateDtoProofClassEnum valueOf(String name) =>
      _$employmentRelationshipsCreateDtoProofClassEnumValueOf(name);
}
