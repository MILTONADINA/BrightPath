//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_batch_item_view.g.dart';

/// SyncBatchItemView
///
/// Properties:
/// * [intentId]
/// * [status]
/// * [code] - Stable error code of a refused item
/// * [serverId] - Refused for a stored record: its id
/// * [serverUpdatedAt] - Refused for a stored record: its current server version
@BuiltValue()
abstract class SyncBatchItemView
    implements Built<SyncBatchItemView, SyncBatchItemViewBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'status')
  SyncBatchItemViewStatusEnum get status;
  // enum statusEnum {  COMMITTED,  REJECTED,  PENDING,  CONFLICTED,  INDETERMINATE,  UNAUTHORIZED,  UNSUPPORTED_VERSION,  CHANGED_AUTHORITY,  };

  /// Stable error code of a refused item
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Refused for a stored record: its id
  @BuiltValueField(wireName: r'server_id')
  String? get serverId;

  /// Refused for a stored record: its current server version
  @BuiltValueField(wireName: r'server_updated_at')
  DateTime? get serverUpdatedAt;

  SyncBatchItemView._();

  factory SyncBatchItemView([void updates(SyncBatchItemViewBuilder b)]) =
      _$SyncBatchItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncBatchItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncBatchItemView> get serializer =>
      _$SyncBatchItemViewSerializer();
}

class _$SyncBatchItemViewSerializer
    implements PrimitiveSerializer<SyncBatchItemView> {
  @override
  final Iterable<Type> types = const [SyncBatchItemView, _$SyncBatchItemView];

  @override
  final String wireName = r'SyncBatchItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncBatchItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SyncBatchItemViewStatusEnum),
    );
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.serverId != null) {
      yield r'server_id';
      yield serializers.serialize(
        object.serverId,
        specifiedType: const FullType(String),
      );
    }
    if (object.serverUpdatedAt != null) {
      yield r'server_updated_at';
      yield serializers.serialize(
        object.serverUpdatedAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncBatchItemView object, {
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
    required SyncBatchItemViewBuilder result,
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
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SyncBatchItemViewStatusEnum),
          ) as SyncBatchItemViewStatusEnum;
          result.status = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'server_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.serverId = valueDes;
          break;
        case r'server_updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.serverUpdatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncBatchItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncBatchItemViewBuilder();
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

class SyncBatchItemViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMMITTED')
  static const SyncBatchItemViewStatusEnum COMMITTED =
      _$syncBatchItemViewStatusEnum_COMMITTED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const SyncBatchItemViewStatusEnum REJECTED =
      _$syncBatchItemViewStatusEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const SyncBatchItemViewStatusEnum PENDING =
      _$syncBatchItemViewStatusEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'CONFLICTED')
  static const SyncBatchItemViewStatusEnum CONFLICTED =
      _$syncBatchItemViewStatusEnum_CONFLICTED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const SyncBatchItemViewStatusEnum INDETERMINATE =
      _$syncBatchItemViewStatusEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'UNAUTHORIZED')
  static const SyncBatchItemViewStatusEnum UNAUTHORIZED =
      _$syncBatchItemViewStatusEnum_UNAUTHORIZED;
  @BuiltValueEnumConst(wireName: r'UNSUPPORTED_VERSION')
  static const SyncBatchItemViewStatusEnum UNSUPPORTED_VERSION =
      _$syncBatchItemViewStatusEnum_UNSUPPORTED_VERSION;
  @BuiltValueEnumConst(wireName: r'CHANGED_AUTHORITY')
  static const SyncBatchItemViewStatusEnum CHANGED_AUTHORITY =
      _$syncBatchItemViewStatusEnum_CHANGED_AUTHORITY;

  static Serializer<SyncBatchItemViewStatusEnum> get serializer =>
      _$syncBatchItemViewStatusEnumSerializer;

  const SyncBatchItemViewStatusEnum._(String name) : super(name);

  static BuiltSet<SyncBatchItemViewStatusEnum> get values =>
      _$syncBatchItemViewStatusEnumValues;
  static SyncBatchItemViewStatusEnum valueOf(String name) =>
      _$syncBatchItemViewStatusEnumValueOf(name);
}
