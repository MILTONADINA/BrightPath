//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_deletion_plan_item_dto.g.dart';

/// TenancyLifecycleDeletionPlanItemDto
///
/// Properties:
/// * [id]
/// * [dataClass] - Counsel data class, or '*' when no policy row exists
/// * [store]
/// * [plannedAction]
/// * [outcome]
/// * [holdRef]
/// * [irreversibleOmission] - Disclosed irreversible omission
/// * [attempts]
@BuiltValue()
abstract class TenancyLifecycleDeletionPlanItemDto
    implements
        Built<
          TenancyLifecycleDeletionPlanItemDto,
          TenancyLifecycleDeletionPlanItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Counsel data class, or '*' when no policy row exists
  @BuiltValueField(wireName: r'data_class')
  String get dataClass;

  @BuiltValueField(wireName: r'store')
  TenancyLifecycleDeletionPlanItemDtoStoreEnum get store;
  // enum storeEnum {  auth,  database,  storage,  search,  event,  job,  cache,  device,  provider,  backup,  };

  @BuiltValueField(wireName: r'planned_action')
  TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum get plannedAction;
  // enum plannedActionEnum {  retain_legal_hold,  retain_immutable_history,  retain_no_policy,  retain_policy,  purge,  };

  @BuiltValueField(wireName: r'outcome')
  TenancyLifecycleDeletionPlanItemDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  not_started,  retained,  held,  purged,  failed,  indeterminate,  };

  @BuiltValueField(wireName: r'hold_ref')
  String? get holdRef;

  /// Disclosed irreversible omission
  @BuiltValueField(wireName: r'irreversible_omission')
  String? get irreversibleOmission;

  @BuiltValueField(wireName: r'attempts')
  num get attempts;

  TenancyLifecycleDeletionPlanItemDto._();

  factory TenancyLifecycleDeletionPlanItemDto([
    void updates(TenancyLifecycleDeletionPlanItemDtoBuilder b),
  ]) = _$TenancyLifecycleDeletionPlanItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleDeletionPlanItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleDeletionPlanItemDto> get serializer =>
      _$TenancyLifecycleDeletionPlanItemDtoSerializer();
}

class _$TenancyLifecycleDeletionPlanItemDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleDeletionPlanItemDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleDeletionPlanItemDto,
    _$TenancyLifecycleDeletionPlanItemDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleDeletionPlanItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleDeletionPlanItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'data_class';
    yield serializers.serialize(
      object.dataClass,
      specifiedType: const FullType(String),
    );
    yield r'store';
    yield serializers.serialize(
      object.store,
      specifiedType: const FullType(
        TenancyLifecycleDeletionPlanItemDtoStoreEnum,
      ),
    );
    yield r'planned_action';
    yield serializers.serialize(
      object.plannedAction,
      specifiedType: const FullType(
        TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum,
      ),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        TenancyLifecycleDeletionPlanItemDtoOutcomeEnum,
      ),
    );
    yield r'hold_ref';
    yield object.holdRef == null
        ? null
        : serializers.serialize(
            object.holdRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'irreversible_omission';
    yield object.irreversibleOmission == null
        ? null
        : serializers.serialize(
            object.irreversibleOmission,
            specifiedType: const FullType.nullable(String),
          );
    yield r'attempts';
    yield serializers.serialize(
      object.attempts,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleDeletionPlanItemDto object, {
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
    required TenancyLifecycleDeletionPlanItemDtoBuilder result,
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
        case r'data_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dataClass = valueDes;
          break;
        case r'store':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleDeletionPlanItemDtoStoreEnum,
                    ),
                  )
                  as TenancyLifecycleDeletionPlanItemDtoStoreEnum;
          result.store = valueDes;
          break;
        case r'planned_action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum,
                    ),
                  )
                  as TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum;
          result.plannedAction = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleDeletionPlanItemDtoOutcomeEnum,
                    ),
                  )
                  as TenancyLifecycleDeletionPlanItemDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'hold_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.holdRef = valueDes;
          break;
        case r'irreversible_omission':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.irreversibleOmission = valueDes;
          break;
        case r'attempts':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attempts = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleDeletionPlanItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleDeletionPlanItemDtoBuilder();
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

class TenancyLifecycleDeletionPlanItemDtoStoreEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'auth')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum auth =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_auth;
  @BuiltValueEnumConst(wireName: r'database')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum database =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_database;
  @BuiltValueEnumConst(wireName: r'storage')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum storage =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_storage;
  @BuiltValueEnumConst(wireName: r'search')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum search =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_search;
  @BuiltValueEnumConst(wireName: r'event')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum event =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_event;
  @BuiltValueEnumConst(wireName: r'job')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum job =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_job;
  @BuiltValueEnumConst(wireName: r'cache')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum cache =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_cache;
  @BuiltValueEnumConst(wireName: r'device')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum device =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_device;
  @BuiltValueEnumConst(wireName: r'provider')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum provider =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_provider;
  @BuiltValueEnumConst(wireName: r'backup')
  static const TenancyLifecycleDeletionPlanItemDtoStoreEnum backup =
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnum_backup;

  static Serializer<TenancyLifecycleDeletionPlanItemDtoStoreEnum>
  get serializer => _$tenancyLifecycleDeletionPlanItemDtoStoreEnumSerializer;

  const TenancyLifecycleDeletionPlanItemDtoStoreEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleDeletionPlanItemDtoStoreEnum> get values =>
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnumValues;
  static TenancyLifecycleDeletionPlanItemDtoStoreEnum valueOf(String name) =>
      _$tenancyLifecycleDeletionPlanItemDtoStoreEnumValueOf(name);
}

class TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'retain_legal_hold')
  static const TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum
  retainLegalHold =
      _$tenancyLifecycleDeletionPlanItemDtoPlannedActionEnum_retainLegalHold;
  @BuiltValueEnumConst(wireName: r'retain_immutable_history')
  static const TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum
  retainImmutableHistory =
      _$tenancyLifecycleDeletionPlanItemDtoPlannedActionEnum_retainImmutableHistory;
  @BuiltValueEnumConst(wireName: r'retain_no_policy')
  static const TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum
  retainNoPolicy =
      _$tenancyLifecycleDeletionPlanItemDtoPlannedActionEnum_retainNoPolicy;
  @BuiltValueEnumConst(wireName: r'retain_policy')
  static const TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum
  retainPolicy =
      _$tenancyLifecycleDeletionPlanItemDtoPlannedActionEnum_retainPolicy;
  @BuiltValueEnumConst(wireName: r'purge')
  static const TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum purge =
      _$tenancyLifecycleDeletionPlanItemDtoPlannedActionEnum_purge;

  static Serializer<TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum>
  get serializer =>
      _$tenancyLifecycleDeletionPlanItemDtoPlannedActionEnumSerializer;

  const TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum>
  get values => _$tenancyLifecycleDeletionPlanItemDtoPlannedActionEnumValues;
  static TenancyLifecycleDeletionPlanItemDtoPlannedActionEnum valueOf(
    String name,
  ) => _$tenancyLifecycleDeletionPlanItemDtoPlannedActionEnumValueOf(name);
}

class TenancyLifecycleDeletionPlanItemDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'not_started')
  static const TenancyLifecycleDeletionPlanItemDtoOutcomeEnum notStarted =
      _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnum_notStarted;
  @BuiltValueEnumConst(wireName: r'retained')
  static const TenancyLifecycleDeletionPlanItemDtoOutcomeEnum retained =
      _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnum_retained;
  @BuiltValueEnumConst(wireName: r'held')
  static const TenancyLifecycleDeletionPlanItemDtoOutcomeEnum held =
      _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnum_held;
  @BuiltValueEnumConst(wireName: r'purged')
  static const TenancyLifecycleDeletionPlanItemDtoOutcomeEnum purged =
      _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnum_purged;
  @BuiltValueEnumConst(wireName: r'failed')
  static const TenancyLifecycleDeletionPlanItemDtoOutcomeEnum failed =
      _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnum_failed;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const TenancyLifecycleDeletionPlanItemDtoOutcomeEnum indeterminate =
      _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnum_indeterminate;

  static Serializer<TenancyLifecycleDeletionPlanItemDtoOutcomeEnum>
  get serializer => _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnumSerializer;

  const TenancyLifecycleDeletionPlanItemDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleDeletionPlanItemDtoOutcomeEnum> get values =>
      _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnumValues;
  static TenancyLifecycleDeletionPlanItemDtoOutcomeEnum valueOf(String name) =>
      _$tenancyLifecycleDeletionPlanItemDtoOutcomeEnumValueOf(name);
}
