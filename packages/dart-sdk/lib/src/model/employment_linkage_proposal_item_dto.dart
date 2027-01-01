//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_linkage_proposal_item_dto.g.dart';

/// EmploymentLinkageProposalItemDto
///
/// Properties:
/// * [id]
/// * [leftStaffId]
/// * [rightStaffId]
/// * [leftName]
/// * [rightName]
/// * [proofClass]
/// * [version]
/// * [state]
/// * [canConfirm] - False when the caller may not confirm it
@BuiltValue()
abstract class EmploymentLinkageProposalItemDto
    implements
        Built<EmploymentLinkageProposalItemDto,
            EmploymentLinkageProposalItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'left_staff_id')
  String get leftStaffId;

  @BuiltValueField(wireName: r'right_staff_id')
  String get rightStaffId;

  @BuiltValueField(wireName: r'left_name')
  String get leftName;

  @BuiltValueField(wireName: r'right_name')
  String get rightName;

  @BuiltValueField(wireName: r'proof_class')
  EmploymentLinkageProposalItemDtoProofClassEnum get proofClass;
  // enum proofClassEnum {  identity_document_seen,  school_records_compared,  person_confirmed,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  EmploymentLinkageProposalItemDtoStateEnum get state;
  // enum stateEnum {  proposed,  confirmed,  };

  /// False when the caller may not confirm it
  @BuiltValueField(wireName: r'can_confirm')
  bool get canConfirm;

  EmploymentLinkageProposalItemDto._();

  factory EmploymentLinkageProposalItemDto(
          [void updates(EmploymentLinkageProposalItemDtoBuilder b)]) =
      _$EmploymentLinkageProposalItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentLinkageProposalItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentLinkageProposalItemDto> get serializer =>
      _$EmploymentLinkageProposalItemDtoSerializer();
}

class _$EmploymentLinkageProposalItemDtoSerializer
    implements PrimitiveSerializer<EmploymentLinkageProposalItemDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentLinkageProposalItemDto,
    _$EmploymentLinkageProposalItemDto
  ];

  @override
  final String wireName = r'EmploymentLinkageProposalItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentLinkageProposalItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'left_name';
    yield serializers.serialize(
      object.leftName,
      specifiedType: const FullType(String),
    );
    yield r'right_name';
    yield serializers.serialize(
      object.rightName,
      specifiedType: const FullType(String),
    );
    yield r'proof_class';
    yield serializers.serialize(
      object.proofClass,
      specifiedType:
          const FullType(EmploymentLinkageProposalItemDtoProofClassEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(EmploymentLinkageProposalItemDtoStateEnum),
    );
    yield r'can_confirm';
    yield serializers.serialize(
      object.canConfirm,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentLinkageProposalItemDto object, {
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
    required EmploymentLinkageProposalItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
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
        case r'left_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leftName = valueDes;
          break;
        case r'right_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rightName = valueDes;
          break;
        case r'proof_class':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentLinkageProposalItemDtoProofClassEnum),
          ) as EmploymentLinkageProposalItemDtoProofClassEnum;
          result.proofClass = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentLinkageProposalItemDtoStateEnum),
          ) as EmploymentLinkageProposalItemDtoStateEnum;
          result.state = valueDes;
          break;
        case r'can_confirm':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canConfirm = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentLinkageProposalItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentLinkageProposalItemDtoBuilder();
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

class EmploymentLinkageProposalItemDtoProofClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'identity_document_seen')
  static const EmploymentLinkageProposalItemDtoProofClassEnum
      identityDocumentSeen =
      _$employmentLinkageProposalItemDtoProofClassEnum_identityDocumentSeen;
  @BuiltValueEnumConst(wireName: r'school_records_compared')
  static const EmploymentLinkageProposalItemDtoProofClassEnum
      schoolRecordsCompared =
      _$employmentLinkageProposalItemDtoProofClassEnum_schoolRecordsCompared;
  @BuiltValueEnumConst(wireName: r'person_confirmed')
  static const EmploymentLinkageProposalItemDtoProofClassEnum personConfirmed =
      _$employmentLinkageProposalItemDtoProofClassEnum_personConfirmed;

  static Serializer<EmploymentLinkageProposalItemDtoProofClassEnum>
      get serializer =>
          _$employmentLinkageProposalItemDtoProofClassEnumSerializer;

  const EmploymentLinkageProposalItemDtoProofClassEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentLinkageProposalItemDtoProofClassEnum> get values =>
      _$employmentLinkageProposalItemDtoProofClassEnumValues;
  static EmploymentLinkageProposalItemDtoProofClassEnum valueOf(String name) =>
      _$employmentLinkageProposalItemDtoProofClassEnumValueOf(name);
}

class EmploymentLinkageProposalItemDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proposed')
  static const EmploymentLinkageProposalItemDtoStateEnum proposed =
      _$employmentLinkageProposalItemDtoStateEnum_proposed;
  @BuiltValueEnumConst(wireName: r'confirmed')
  static const EmploymentLinkageProposalItemDtoStateEnum confirmed =
      _$employmentLinkageProposalItemDtoStateEnum_confirmed;

  static Serializer<EmploymentLinkageProposalItemDtoStateEnum> get serializer =>
      _$employmentLinkageProposalItemDtoStateEnumSerializer;

  const EmploymentLinkageProposalItemDtoStateEnum._(String name) : super(name);

  static BuiltSet<EmploymentLinkageProposalItemDtoStateEnum> get values =>
      _$employmentLinkageProposalItemDtoStateEnumValues;
  static EmploymentLinkageProposalItemDtoStateEnum valueOf(String name) =>
      _$employmentLinkageProposalItemDtoStateEnumValueOf(name);
}
