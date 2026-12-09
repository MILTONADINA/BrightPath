//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_work_item_attempt_view.g.dart';

/// PrivacyWorkItemAttemptView
///
/// Properties:
/// * [store]
/// * [state]
/// * [retries]
/// * [changed] - False when the attempt id was already recorded (replay)
@BuiltValue()
abstract class PrivacyWorkItemAttemptView
    implements
        Built<PrivacyWorkItemAttemptView, PrivacyWorkItemAttemptViewBuilder> {
  @BuiltValueField(wireName: r'store')
  PrivacyWorkItemAttemptViewStoreEnum get store;
  // enum storeEnum {  DATABASE,  AUTH,  STORAGE,  SEARCH,  CACHE,  DEVICE,  PROVIDER,  BACKUP,  TOMBSTONE,  };

  @BuiltValueField(wireName: r'state')
  PrivacyWorkItemAttemptViewStateEnum get state;
  // enum stateEnum {  PENDING,  DONE,  FAILED,  EXCEPTED,  };

  @BuiltValueField(wireName: r'retries')
  int get retries;

  /// False when the attempt id was already recorded (replay)
  @BuiltValueField(wireName: r'changed')
  bool get changed;

  PrivacyWorkItemAttemptView._();

  factory PrivacyWorkItemAttemptView([
    void updates(PrivacyWorkItemAttemptViewBuilder b),
  ]) = _$PrivacyWorkItemAttemptView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyWorkItemAttemptViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyWorkItemAttemptView> get serializer =>
      _$PrivacyWorkItemAttemptViewSerializer();
}

class _$PrivacyWorkItemAttemptViewSerializer
    implements PrimitiveSerializer<PrivacyWorkItemAttemptView> {
  @override
  final Iterable<Type> types = const [
    PrivacyWorkItemAttemptView,
    _$PrivacyWorkItemAttemptView,
  ];

  @override
  final String wireName = r'PrivacyWorkItemAttemptView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyWorkItemAttemptView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'store';
    yield serializers.serialize(
      object.store,
      specifiedType: const FullType(PrivacyWorkItemAttemptViewStoreEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PrivacyWorkItemAttemptViewStateEnum),
    );
    yield r'retries';
    yield serializers.serialize(
      object.retries,
      specifiedType: const FullType(int),
    );
    yield r'changed';
    yield serializers.serialize(
      object.changed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyWorkItemAttemptView object, {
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
    required PrivacyWorkItemAttemptViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'store':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyWorkItemAttemptViewStoreEnum,
                    ),
                  )
                  as PrivacyWorkItemAttemptViewStoreEnum;
          result.store = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyWorkItemAttemptViewStateEnum,
                    ),
                  )
                  as PrivacyWorkItemAttemptViewStateEnum;
          result.state = valueDes;
          break;
        case r'retries':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.retries = valueDes;
          break;
        case r'changed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.changed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyWorkItemAttemptView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyWorkItemAttemptViewBuilder();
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

class PrivacyWorkItemAttemptViewStoreEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATABASE')
  static const PrivacyWorkItemAttemptViewStoreEnum DATABASE =
      _$privacyWorkItemAttemptViewStoreEnum_DATABASE;
  @BuiltValueEnumConst(wireName: r'AUTH')
  static const PrivacyWorkItemAttemptViewStoreEnum AUTH =
      _$privacyWorkItemAttemptViewStoreEnum_AUTH;
  @BuiltValueEnumConst(wireName: r'STORAGE')
  static const PrivacyWorkItemAttemptViewStoreEnum STORAGE =
      _$privacyWorkItemAttemptViewStoreEnum_STORAGE;
  @BuiltValueEnumConst(wireName: r'SEARCH')
  static const PrivacyWorkItemAttemptViewStoreEnum SEARCH =
      _$privacyWorkItemAttemptViewStoreEnum_SEARCH;
  @BuiltValueEnumConst(wireName: r'CACHE')
  static const PrivacyWorkItemAttemptViewStoreEnum CACHE =
      _$privacyWorkItemAttemptViewStoreEnum_CACHE;
  @BuiltValueEnumConst(wireName: r'DEVICE')
  static const PrivacyWorkItemAttemptViewStoreEnum DEVICE =
      _$privacyWorkItemAttemptViewStoreEnum_DEVICE;
  @BuiltValueEnumConst(wireName: r'PROVIDER')
  static const PrivacyWorkItemAttemptViewStoreEnum PROVIDER =
      _$privacyWorkItemAttemptViewStoreEnum_PROVIDER;
  @BuiltValueEnumConst(wireName: r'BACKUP')
  static const PrivacyWorkItemAttemptViewStoreEnum BACKUP =
      _$privacyWorkItemAttemptViewStoreEnum_BACKUP;
  @BuiltValueEnumConst(wireName: r'TOMBSTONE')
  static const PrivacyWorkItemAttemptViewStoreEnum TOMBSTONE =
      _$privacyWorkItemAttemptViewStoreEnum_TOMBSTONE;

  static Serializer<PrivacyWorkItemAttemptViewStoreEnum> get serializer =>
      _$privacyWorkItemAttemptViewStoreEnumSerializer;

  const PrivacyWorkItemAttemptViewStoreEnum._(String name) : super(name);

  static BuiltSet<PrivacyWorkItemAttemptViewStoreEnum> get values =>
      _$privacyWorkItemAttemptViewStoreEnumValues;
  static PrivacyWorkItemAttemptViewStoreEnum valueOf(String name) =>
      _$privacyWorkItemAttemptViewStoreEnumValueOf(name);
}

class PrivacyWorkItemAttemptViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const PrivacyWorkItemAttemptViewStateEnum PENDING =
      _$privacyWorkItemAttemptViewStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'DONE')
  static const PrivacyWorkItemAttemptViewStateEnum DONE =
      _$privacyWorkItemAttemptViewStateEnum_DONE;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const PrivacyWorkItemAttemptViewStateEnum FAILED =
      _$privacyWorkItemAttemptViewStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'EXCEPTED')
  static const PrivacyWorkItemAttemptViewStateEnum EXCEPTED =
      _$privacyWorkItemAttemptViewStateEnum_EXCEPTED;

  static Serializer<PrivacyWorkItemAttemptViewStateEnum> get serializer =>
      _$privacyWorkItemAttemptViewStateEnumSerializer;

  const PrivacyWorkItemAttemptViewStateEnum._(String name) : super(name);

  static BuiltSet<PrivacyWorkItemAttemptViewStateEnum> get values =>
      _$privacyWorkItemAttemptViewStateEnumValues;
  static PrivacyWorkItemAttemptViewStateEnum valueOf(String name) =>
      _$privacyWorkItemAttemptViewStateEnumValueOf(name);
}
