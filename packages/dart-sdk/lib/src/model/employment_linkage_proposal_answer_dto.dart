//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_linkage_proposal_answer_dto.g.dart';

/// EmploymentLinkageProposalAnswerDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [version]
/// * [state]
/// * [actedBy]
@BuiltValue()
abstract class EmploymentLinkageProposalAnswerDto
    implements
        Built<EmploymentLinkageProposalAnswerDto,
            EmploymentLinkageProposalAnswerDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  EmploymentLinkageProposalAnswerDtoStateEnum get state;
  // enum stateEnum {  proposed,  confirmed,  };

  @BuiltValueField(wireName: r'acted_by')
  String get actedBy;

  EmploymentLinkageProposalAnswerDto._();

  factory EmploymentLinkageProposalAnswerDto(
          [void updates(EmploymentLinkageProposalAnswerDtoBuilder b)]) =
      _$EmploymentLinkageProposalAnswerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentLinkageProposalAnswerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentLinkageProposalAnswerDto> get serializer =>
      _$EmploymentLinkageProposalAnswerDtoSerializer();
}

class _$EmploymentLinkageProposalAnswerDtoSerializer
    implements PrimitiveSerializer<EmploymentLinkageProposalAnswerDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentLinkageProposalAnswerDto,
    _$EmploymentLinkageProposalAnswerDto
  ];

  @override
  final String wireName = r'EmploymentLinkageProposalAnswerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentLinkageProposalAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType:
          const FullType(EmploymentLinkageProposalAnswerDtoStateEnum),
    );
    yield r'acted_by';
    yield serializers.serialize(
      object.actedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentLinkageProposalAnswerDto object, {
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
    required EmploymentLinkageProposalAnswerDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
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
                const FullType(EmploymentLinkageProposalAnswerDtoStateEnum),
          ) as EmploymentLinkageProposalAnswerDtoStateEnum;
          result.state = valueDes;
          break;
        case r'acted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.actedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentLinkageProposalAnswerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentLinkageProposalAnswerDtoBuilder();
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

class EmploymentLinkageProposalAnswerDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proposed')
  static const EmploymentLinkageProposalAnswerDtoStateEnum proposed =
      _$employmentLinkageProposalAnswerDtoStateEnum_proposed;
  @BuiltValueEnumConst(wireName: r'confirmed')
  static const EmploymentLinkageProposalAnswerDtoStateEnum confirmed =
      _$employmentLinkageProposalAnswerDtoStateEnum_confirmed;

  static Serializer<EmploymentLinkageProposalAnswerDtoStateEnum>
      get serializer => _$employmentLinkageProposalAnswerDtoStateEnumSerializer;

  const EmploymentLinkageProposalAnswerDtoStateEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentLinkageProposalAnswerDtoStateEnum> get values =>
      _$employmentLinkageProposalAnswerDtoStateEnumValues;
  static EmploymentLinkageProposalAnswerDtoStateEnum valueOf(String name) =>
      _$employmentLinkageProposalAnswerDtoStateEnumValueOf(name);
}
