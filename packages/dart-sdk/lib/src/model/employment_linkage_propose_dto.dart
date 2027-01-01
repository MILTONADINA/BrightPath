//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_linkage_propose_dto.g.dart';

/// EmploymentLinkageProposeDto
///
/// Properties:
/// * [intentId]
/// * [leftStaffId]
/// * [rightStaffId]
/// * [proofClass]
@BuiltValue()
abstract class EmploymentLinkageProposeDto
    implements
        Built<EmploymentLinkageProposeDto, EmploymentLinkageProposeDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'left_staff_id')
  String get leftStaffId;

  @BuiltValueField(wireName: r'right_staff_id')
  String get rightStaffId;

  @BuiltValueField(wireName: r'proof_class')
  EmploymentLinkageProposeDtoProofClassEnum get proofClass;
  // enum proofClassEnum {  identity_document_seen,  school_records_compared,  person_confirmed,  };

  EmploymentLinkageProposeDto._();

  factory EmploymentLinkageProposeDto(
          [void updates(EmploymentLinkageProposeDtoBuilder b)]) =
      _$EmploymentLinkageProposeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentLinkageProposeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentLinkageProposeDto> get serializer =>
      _$EmploymentLinkageProposeDtoSerializer();
}

class _$EmploymentLinkageProposeDtoSerializer
    implements PrimitiveSerializer<EmploymentLinkageProposeDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentLinkageProposeDto,
    _$EmploymentLinkageProposeDto
  ];

  @override
  final String wireName = r'EmploymentLinkageProposeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentLinkageProposeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'left_staff_id';
    yield serializers.serialize(
      object.leftStaffId,
      specifiedType: const FullType(String),
    );
    yield r'right_staff_id';
    yield serializers.serialize(
      object.rightStaffId,
      specifiedType: const FullType(String),
    );
    yield r'proof_class';
    yield serializers.serialize(
      object.proofClass,
      specifiedType: const FullType(EmploymentLinkageProposeDtoProofClassEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentLinkageProposeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentLinkageProposeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'left_staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leftStaffId = valueDes;
          break;
        case r'right_staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rightStaffId = valueDes;
          break;
        case r'proof_class':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentLinkageProposeDtoProofClassEnum),
          ) as EmploymentLinkageProposeDtoProofClassEnum;
          result.proofClass = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentLinkageProposeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentLinkageProposeDtoBuilder();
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

class EmploymentLinkageProposeDtoProofClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'identity_document_seen')
  static const EmploymentLinkageProposeDtoProofClassEnum identityDocumentSeen =
      _$employmentLinkageProposeDtoProofClassEnum_identityDocumentSeen;
  @BuiltValueEnumConst(wireName: r'school_records_compared')
  static const EmploymentLinkageProposeDtoProofClassEnum schoolRecordsCompared =
      _$employmentLinkageProposeDtoProofClassEnum_schoolRecordsCompared;
  @BuiltValueEnumConst(wireName: r'person_confirmed')
  static const EmploymentLinkageProposeDtoProofClassEnum personConfirmed =
      _$employmentLinkageProposeDtoProofClassEnum_personConfirmed;

  static Serializer<EmploymentLinkageProposeDtoProofClassEnum> get serializer =>
      _$employmentLinkageProposeDtoProofClassEnumSerializer;

  const EmploymentLinkageProposeDtoProofClassEnum._(String name) : super(name);

  static BuiltSet<EmploymentLinkageProposeDtoProofClassEnum> get values =>
      _$employmentLinkageProposeDtoProofClassEnumValues;
  static EmploymentLinkageProposeDtoProofClassEnum valueOf(String name) =>
      _$employmentLinkageProposeDtoProofClassEnumValueOf(name);
}
