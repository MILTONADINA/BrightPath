//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_linkage_view_dto.g.dart';

/// EmploymentRelationshipsLinkageViewDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [scopeKind]
/// * [leftRef]
/// * [rightRef]
/// * [state]
/// * [createdAt]
/// * [leftName]
/// * [rightName]
@BuiltValue()
abstract class EmploymentRelationshipsLinkageViewDto
    implements
        Built<EmploymentRelationshipsLinkageViewDto,
            EmploymentRelationshipsLinkageViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  EmploymentRelationshipsLinkageViewDtoKindEnum get kind;
  // enum kindEnum {  person_account,  person_employment,  employment_payee,  };

  @BuiltValueField(wireName: r'scope_kind')
  EmploymentRelationshipsLinkageViewDtoScopeKindEnum get scopeKind;
  // enum scopeKindEnum {  LEAF,  TENANT,  };

  @BuiltValueField(wireName: r'left_ref')
  String get leftRef;

  @BuiltValueField(wireName: r'right_ref')
  String get rightRef;

  @BuiltValueField(wireName: r'state')
  EmploymentRelationshipsLinkageViewDtoStateEnum get state;
  // enum stateEnum {  pending,  verified,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'left_name')
  String get leftName;

  @BuiltValueField(wireName: r'right_name')
  String get rightName;

  EmploymentRelationshipsLinkageViewDto._();

  factory EmploymentRelationshipsLinkageViewDto(
          [void updates(EmploymentRelationshipsLinkageViewDtoBuilder b)]) =
      _$EmploymentRelationshipsLinkageViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsLinkageViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsLinkageViewDto> get serializer =>
      _$EmploymentRelationshipsLinkageViewDtoSerializer();
}

class _$EmploymentRelationshipsLinkageViewDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsLinkageViewDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsLinkageViewDto,
    _$EmploymentRelationshipsLinkageViewDto
  ];

  @override
  final String wireName = r'EmploymentRelationshipsLinkageViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsLinkageViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType:
          const FullType(EmploymentRelationshipsLinkageViewDtoKindEnum),
    );
    yield r'scope_kind';
    yield serializers.serialize(
      object.scopeKind,
      specifiedType:
          const FullType(EmploymentRelationshipsLinkageViewDtoScopeKindEnum),
    );
    yield r'left_ref';
    yield serializers.serialize(
      object.leftRef,
      specifiedType: const FullType(String),
    );
    yield r'right_ref';
    yield serializers.serialize(
      object.rightRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType:
          const FullType(EmploymentRelationshipsLinkageViewDtoStateEnum),
    );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsLinkageViewDto object, {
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
    required EmploymentRelationshipsLinkageViewDtoBuilder result,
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
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentRelationshipsLinkageViewDtoKindEnum),
          ) as EmploymentRelationshipsLinkageViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'scope_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                EmploymentRelationshipsLinkageViewDtoScopeKindEnum),
          ) as EmploymentRelationshipsLinkageViewDtoScopeKindEnum;
          result.scopeKind = valueDes;
          break;
        case r'left_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leftRef = valueDes;
          break;
        case r'right_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rightRef = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentRelationshipsLinkageViewDtoStateEnum),
          ) as EmploymentRelationshipsLinkageViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsLinkageViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsLinkageViewDtoBuilder();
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

class EmploymentRelationshipsLinkageViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'person_account')
  static const EmploymentRelationshipsLinkageViewDtoKindEnum personAccount =
      _$employmentRelationshipsLinkageViewDtoKindEnum_personAccount;
  @BuiltValueEnumConst(wireName: r'person_employment')
  static const EmploymentRelationshipsLinkageViewDtoKindEnum personEmployment =
      _$employmentRelationshipsLinkageViewDtoKindEnum_personEmployment;
  @BuiltValueEnumConst(wireName: r'employment_payee')
  static const EmploymentRelationshipsLinkageViewDtoKindEnum employmentPayee =
      _$employmentRelationshipsLinkageViewDtoKindEnum_employmentPayee;

  static Serializer<EmploymentRelationshipsLinkageViewDtoKindEnum>
      get serializer =>
          _$employmentRelationshipsLinkageViewDtoKindEnumSerializer;

  const EmploymentRelationshipsLinkageViewDtoKindEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentRelationshipsLinkageViewDtoKindEnum> get values =>
      _$employmentRelationshipsLinkageViewDtoKindEnumValues;
  static EmploymentRelationshipsLinkageViewDtoKindEnum valueOf(String name) =>
      _$employmentRelationshipsLinkageViewDtoKindEnumValueOf(name);
}

class EmploymentRelationshipsLinkageViewDtoScopeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LEAF')
  static const EmploymentRelationshipsLinkageViewDtoScopeKindEnum LEAF =
      _$employmentRelationshipsLinkageViewDtoScopeKindEnum_LEAF;
  @BuiltValueEnumConst(wireName: r'TENANT')
  static const EmploymentRelationshipsLinkageViewDtoScopeKindEnum TENANT =
      _$employmentRelationshipsLinkageViewDtoScopeKindEnum_TENANT;

  static Serializer<EmploymentRelationshipsLinkageViewDtoScopeKindEnum>
      get serializer =>
          _$employmentRelationshipsLinkageViewDtoScopeKindEnumSerializer;

  const EmploymentRelationshipsLinkageViewDtoScopeKindEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentRelationshipsLinkageViewDtoScopeKindEnum>
      get values => _$employmentRelationshipsLinkageViewDtoScopeKindEnumValues;
  static EmploymentRelationshipsLinkageViewDtoScopeKindEnum valueOf(
          String name) =>
      _$employmentRelationshipsLinkageViewDtoScopeKindEnumValueOf(name);
}

class EmploymentRelationshipsLinkageViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const EmploymentRelationshipsLinkageViewDtoStateEnum pending =
      _$employmentRelationshipsLinkageViewDtoStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'verified')
  static const EmploymentRelationshipsLinkageViewDtoStateEnum verified =
      _$employmentRelationshipsLinkageViewDtoStateEnum_verified;

  static Serializer<EmploymentRelationshipsLinkageViewDtoStateEnum>
      get serializer =>
          _$employmentRelationshipsLinkageViewDtoStateEnumSerializer;

  const EmploymentRelationshipsLinkageViewDtoStateEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentRelationshipsLinkageViewDtoStateEnum> get values =>
      _$employmentRelationshipsLinkageViewDtoStateEnumValues;
  static EmploymentRelationshipsLinkageViewDtoStateEnum valueOf(String name) =>
      _$employmentRelationshipsLinkageViewDtoStateEnumValueOf(name);
}
