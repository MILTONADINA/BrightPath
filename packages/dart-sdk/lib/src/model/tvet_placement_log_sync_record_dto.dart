//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_log_sync_record_dto.g.dart';

/// TvetPlacementLogSyncRecordDto
///
/// Properties:
/// * [clientEntryId]
/// * [deviceId]
/// * [deviceSeq]
/// * [origin]
/// * [contentDigest] - SHA-256 hex digest computed by the server
/// * [serverReceivedAt]
/// * [clientAuthoredAt]
/// * [logbookId]
/// * [entryVersion] - The entry version committed by this sync
@BuiltValue()
abstract class TvetPlacementLogSyncRecordDto
    implements
        Built<
          TvetPlacementLogSyncRecordDto,
          TvetPlacementLogSyncRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'client_entry_id')
  String get clientEntryId;

  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  @BuiltValueField(wireName: r'device_seq')
  num get deviceSeq;

  @BuiltValueField(wireName: r'origin')
  TvetPlacementLogSyncRecordDtoOriginEnum get origin;
  // enum originEnum {  online,  offline,  };

  /// SHA-256 hex digest computed by the server
  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  @BuiltValueField(wireName: r'server_received_at')
  DateTime get serverReceivedAt;

  @BuiltValueField(wireName: r'client_authored_at')
  DateTime? get clientAuthoredAt;

  @BuiltValueField(wireName: r'logbook_id')
  String get logbookId;

  /// The entry version committed by this sync
  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  TvetPlacementLogSyncRecordDto._();

  factory TvetPlacementLogSyncRecordDto([
    void updates(TvetPlacementLogSyncRecordDtoBuilder b),
  ]) = _$TvetPlacementLogSyncRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementLogSyncRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementLogSyncRecordDto> get serializer =>
      _$TvetPlacementLogSyncRecordDtoSerializer();
}

class _$TvetPlacementLogSyncRecordDtoSerializer
    implements PrimitiveSerializer<TvetPlacementLogSyncRecordDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementLogSyncRecordDto,
    _$TvetPlacementLogSyncRecordDto,
  ];

  @override
  final String wireName = r'TvetPlacementLogSyncRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementLogSyncRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'client_entry_id';
    yield serializers.serialize(
      object.clientEntryId,
      specifiedType: const FullType(String),
    );
    yield r'device_id';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
    yield r'device_seq';
    yield serializers.serialize(
      object.deviceSeq,
      specifiedType: const FullType(num),
    );
    yield r'origin';
    yield serializers.serialize(
      object.origin,
      specifiedType: const FullType(TvetPlacementLogSyncRecordDtoOriginEnum),
    );
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'server_received_at';
    yield serializers.serialize(
      object.serverReceivedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'client_authored_at';
    yield object.clientAuthoredAt == null
        ? null
        : serializers.serialize(
            object.clientAuthoredAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'logbook_id';
    yield serializers.serialize(
      object.logbookId,
      specifiedType: const FullType(String),
    );
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementLogSyncRecordDto object, {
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
    required TvetPlacementLogSyncRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'client_entry_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientEntryId = valueDes;
          break;
        case r'device_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        case r'device_seq':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.deviceSeq = valueDes;
          break;
        case r'origin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementLogSyncRecordDtoOriginEnum,
                    ),
                  )
                  as TvetPlacementLogSyncRecordDtoOriginEnum;
          result.origin = valueDes;
          break;
        case r'content_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'server_received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.serverReceivedAt = valueDes;
          break;
        case r'client_authored_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.clientAuthoredAt = valueDes;
          break;
        case r'logbook_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.logbookId = valueDes;
          break;
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementLogSyncRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementLogSyncRecordDtoBuilder();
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

class TvetPlacementLogSyncRecordDtoOriginEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'online')
  static const TvetPlacementLogSyncRecordDtoOriginEnum online =
      _$tvetPlacementLogSyncRecordDtoOriginEnum_online;
  @BuiltValueEnumConst(wireName: r'offline')
  static const TvetPlacementLogSyncRecordDtoOriginEnum offline =
      _$tvetPlacementLogSyncRecordDtoOriginEnum_offline;

  static Serializer<TvetPlacementLogSyncRecordDtoOriginEnum> get serializer =>
      _$tvetPlacementLogSyncRecordDtoOriginEnumSerializer;

  const TvetPlacementLogSyncRecordDtoOriginEnum._(String name) : super(name);

  static BuiltSet<TvetPlacementLogSyncRecordDtoOriginEnum> get values =>
      _$tvetPlacementLogSyncRecordDtoOriginEnumValues;
  static TvetPlacementLogSyncRecordDtoOriginEnum valueOf(String name) =>
      _$tvetPlacementLogSyncRecordDtoOriginEnumValueOf(name);
}
