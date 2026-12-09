//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_erasure_work_item_dto.g.dart';

/// LocalePolicyErasureWorkItemDto
///
/// Properties:
/// * [id]
/// * [copyKind]
/// * [copyRef]
/// * [state]
/// * [exceptionGround]
/// * [failureClass] - Reason class only, never a payload
/// * [attempts]
@BuiltValue()
abstract class LocalePolicyErasureWorkItemDto
    implements
        Built<
          LocalePolicyErasureWorkItemDto,
          LocalePolicyErasureWorkItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'copy_kind')
  LocalePolicyErasureWorkItemDtoCopyKindEnum get copyKind;
  // enum copyKindEnum {  primary,  search,  cache,  device,  provider,  backup,  tombstone,  };

  @BuiltValueField(wireName: r'copy_ref')
  String get copyRef;

  @BuiltValueField(wireName: r'state')
  LocalePolicyErasureWorkItemDtoStateEnum get state;
  // enum stateEnum {  pending,  completed,  failed,  lawfully_excepted,  };

  @BuiltValueField(wireName: r'exception_ground')
  String? get exceptionGround;

  /// Reason class only, never a payload
  @BuiltValueField(wireName: r'failure_class')
  String? get failureClass;

  @BuiltValueField(wireName: r'attempts')
  num get attempts;

  LocalePolicyErasureWorkItemDto._();

  factory LocalePolicyErasureWorkItemDto([
    void updates(LocalePolicyErasureWorkItemDtoBuilder b),
  ]) = _$LocalePolicyErasureWorkItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyErasureWorkItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyErasureWorkItemDto> get serializer =>
      _$LocalePolicyErasureWorkItemDtoSerializer();
}

class _$LocalePolicyErasureWorkItemDtoSerializer
    implements PrimitiveSerializer<LocalePolicyErasureWorkItemDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyErasureWorkItemDto,
    _$LocalePolicyErasureWorkItemDto,
  ];

  @override
  final String wireName = r'LocalePolicyErasureWorkItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyErasureWorkItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'copy_kind';
    yield serializers.serialize(
      object.copyKind,
      specifiedType: const FullType(LocalePolicyErasureWorkItemDtoCopyKindEnum),
    );
    yield r'copy_ref';
    yield serializers.serialize(
      object.copyRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LocalePolicyErasureWorkItemDtoStateEnum),
    );
    if (object.exceptionGround != null) {
      yield r'exception_ground';
      yield serializers.serialize(
        object.exceptionGround,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.failureClass != null) {
      yield r'failure_class';
      yield serializers.serialize(
        object.failureClass,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'attempts';
    yield serializers.serialize(
      object.attempts,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyErasureWorkItemDto object, {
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
    required LocalePolicyErasureWorkItemDtoBuilder result,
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
        case r'copy_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyErasureWorkItemDtoCopyKindEnum,
                    ),
                  )
                  as LocalePolicyErasureWorkItemDtoCopyKindEnum;
          result.copyKind = valueDes;
          break;
        case r'copy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyErasureWorkItemDtoStateEnum,
                    ),
                  )
                  as LocalePolicyErasureWorkItemDtoStateEnum;
          result.state = valueDes;
          break;
        case r'exception_ground':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.exceptionGround = valueDes;
          break;
        case r'failure_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.failureClass = valueDes;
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
  LocalePolicyErasureWorkItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyErasureWorkItemDtoBuilder();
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

class LocalePolicyErasureWorkItemDtoCopyKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'primary')
  static const LocalePolicyErasureWorkItemDtoCopyKindEnum primary =
      _$localePolicyErasureWorkItemDtoCopyKindEnum_primary;
  @BuiltValueEnumConst(wireName: r'search')
  static const LocalePolicyErasureWorkItemDtoCopyKindEnum search =
      _$localePolicyErasureWorkItemDtoCopyKindEnum_search;
  @BuiltValueEnumConst(wireName: r'cache')
  static const LocalePolicyErasureWorkItemDtoCopyKindEnum cache =
      _$localePolicyErasureWorkItemDtoCopyKindEnum_cache;
  @BuiltValueEnumConst(wireName: r'device')
  static const LocalePolicyErasureWorkItemDtoCopyKindEnum device =
      _$localePolicyErasureWorkItemDtoCopyKindEnum_device;
  @BuiltValueEnumConst(wireName: r'provider')
  static const LocalePolicyErasureWorkItemDtoCopyKindEnum provider =
      _$localePolicyErasureWorkItemDtoCopyKindEnum_provider;
  @BuiltValueEnumConst(wireName: r'backup')
  static const LocalePolicyErasureWorkItemDtoCopyKindEnum backup =
      _$localePolicyErasureWorkItemDtoCopyKindEnum_backup;
  @BuiltValueEnumConst(wireName: r'tombstone')
  static const LocalePolicyErasureWorkItemDtoCopyKindEnum tombstone =
      _$localePolicyErasureWorkItemDtoCopyKindEnum_tombstone;

  static Serializer<LocalePolicyErasureWorkItemDtoCopyKindEnum>
  get serializer => _$localePolicyErasureWorkItemDtoCopyKindEnumSerializer;

  const LocalePolicyErasureWorkItemDtoCopyKindEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyErasureWorkItemDtoCopyKindEnum> get values =>
      _$localePolicyErasureWorkItemDtoCopyKindEnumValues;
  static LocalePolicyErasureWorkItemDtoCopyKindEnum valueOf(String name) =>
      _$localePolicyErasureWorkItemDtoCopyKindEnumValueOf(name);
}

class LocalePolicyErasureWorkItemDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const LocalePolicyErasureWorkItemDtoStateEnum pending =
      _$localePolicyErasureWorkItemDtoStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LocalePolicyErasureWorkItemDtoStateEnum completed =
      _$localePolicyErasureWorkItemDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'failed')
  static const LocalePolicyErasureWorkItemDtoStateEnum failed =
      _$localePolicyErasureWorkItemDtoStateEnum_failed;
  @BuiltValueEnumConst(wireName: r'lawfully_excepted')
  static const LocalePolicyErasureWorkItemDtoStateEnum lawfullyExcepted =
      _$localePolicyErasureWorkItemDtoStateEnum_lawfullyExcepted;

  static Serializer<LocalePolicyErasureWorkItemDtoStateEnum> get serializer =>
      _$localePolicyErasureWorkItemDtoStateEnumSerializer;

  const LocalePolicyErasureWorkItemDtoStateEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyErasureWorkItemDtoStateEnum> get values =>
      _$localePolicyErasureWorkItemDtoStateEnumValues;
  static LocalePolicyErasureWorkItemDtoStateEnum valueOf(String name) =>
      _$localePolicyErasureWorkItemDtoStateEnumValueOf(name);
}
