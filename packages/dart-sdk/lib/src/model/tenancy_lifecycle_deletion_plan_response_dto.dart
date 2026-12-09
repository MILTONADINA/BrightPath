//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenancy_lifecycle_deletion_plan_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_deletion_plan_response_dto.g.dart';

/// TenancyLifecycleDeletionPlanResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [jurisdiction] - ISO 3166-1 alpha-2, from the tenant record
/// * [state]
/// * [purgePermitted] - False when no counsel retention policy row exists
/// * [policyRef]
/// * [policyVersion]
/// * [holdsStatus]
/// * [items]
/// * [version]
@BuiltValue()
abstract class TenancyLifecycleDeletionPlanResponseDto
    implements
        Built<
          TenancyLifecycleDeletionPlanResponseDto,
          TenancyLifecycleDeletionPlanResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// ISO 3166-1 alpha-2, from the tenant record
  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  @BuiltValueField(wireName: r'state')
  TenancyLifecycleDeletionPlanResponseDtoStateEnum get state;
  // enum stateEnum {  dry_run,  executing,  partial,  completed,  };

  /// False when no counsel retention policy row exists
  @BuiltValueField(wireName: r'purge_permitted')
  bool get purgePermitted;

  @BuiltValueField(wireName: r'policy_ref')
  String? get policyRef;

  @BuiltValueField(wireName: r'policy_version')
  String? get policyVersion;

  @BuiltValueField(wireName: r'holds_status')
  TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum get holdsStatus;
  // enum holdsStatusEnum {  known,  unknown,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<TenancyLifecycleDeletionPlanItemDto> get items;

  @BuiltValueField(wireName: r'version')
  num get version;

  TenancyLifecycleDeletionPlanResponseDto._();

  factory TenancyLifecycleDeletionPlanResponseDto([
    void updates(TenancyLifecycleDeletionPlanResponseDtoBuilder b),
  ]) = _$TenancyLifecycleDeletionPlanResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleDeletionPlanResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleDeletionPlanResponseDto> get serializer =>
      _$TenancyLifecycleDeletionPlanResponseDtoSerializer();
}

class _$TenancyLifecycleDeletionPlanResponseDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleDeletionPlanResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleDeletionPlanResponseDto,
    _$TenancyLifecycleDeletionPlanResponseDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleDeletionPlanResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleDeletionPlanResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TenancyLifecycleDeletionPlanResponseDtoStateEnum,
      ),
    );
    yield r'purge_permitted';
    yield serializers.serialize(
      object.purgePermitted,
      specifiedType: const FullType(bool),
    );
    yield r'policy_ref';
    yield object.policyRef == null
        ? null
        : serializers.serialize(
            object.policyRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'holds_status';
    yield serializers.serialize(
      object.holdsStatus,
      specifiedType: const FullType(
        TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum,
      ),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(TenancyLifecycleDeletionPlanItemDto),
      ]),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleDeletionPlanResponseDto object, {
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
    required TenancyLifecycleDeletionPlanResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleDeletionPlanResponseDtoStateEnum,
                    ),
                  )
                  as TenancyLifecycleDeletionPlanResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'purge_permitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.purgePermitted = valueDes;
          break;
        case r'policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyRef = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'holds_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum,
                    ),
                  )
                  as TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum;
          result.holdsStatus = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TenancyLifecycleDeletionPlanItemDto),
                    ]),
                  )
                  as BuiltList<TenancyLifecycleDeletionPlanItemDto>;
          result.items.replace(valueDes);
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleDeletionPlanResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleDeletionPlanResponseDtoBuilder();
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

class TenancyLifecycleDeletionPlanResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'dry_run')
  static const TenancyLifecycleDeletionPlanResponseDtoStateEnum dryRun =
      _$tenancyLifecycleDeletionPlanResponseDtoStateEnum_dryRun;
  @BuiltValueEnumConst(wireName: r'executing')
  static const TenancyLifecycleDeletionPlanResponseDtoStateEnum executing =
      _$tenancyLifecycleDeletionPlanResponseDtoStateEnum_executing;
  @BuiltValueEnumConst(wireName: r'partial')
  static const TenancyLifecycleDeletionPlanResponseDtoStateEnum partial =
      _$tenancyLifecycleDeletionPlanResponseDtoStateEnum_partial;
  @BuiltValueEnumConst(wireName: r'completed')
  static const TenancyLifecycleDeletionPlanResponseDtoStateEnum completed =
      _$tenancyLifecycleDeletionPlanResponseDtoStateEnum_completed;

  static Serializer<TenancyLifecycleDeletionPlanResponseDtoStateEnum>
  get serializer =>
      _$tenancyLifecycleDeletionPlanResponseDtoStateEnumSerializer;

  const TenancyLifecycleDeletionPlanResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleDeletionPlanResponseDtoStateEnum>
  get values => _$tenancyLifecycleDeletionPlanResponseDtoStateEnumValues;
  static TenancyLifecycleDeletionPlanResponseDtoStateEnum valueOf(
    String name,
  ) => _$tenancyLifecycleDeletionPlanResponseDtoStateEnumValueOf(name);
}

class TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'known')
  static const TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum known =
      _$tenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum_known;
  @BuiltValueEnumConst(wireName: r'unknown')
  static const TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum unknown =
      _$tenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum_unknown;

  static Serializer<TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum>
  get serializer =>
      _$tenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnumSerializer;

  const TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum>
  get values => _$tenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnumValues;
  static TenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnum valueOf(
    String name,
  ) => _$tenancyLifecycleDeletionPlanResponseDtoHoldsStatusEnumValueOf(name);
}
