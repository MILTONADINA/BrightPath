//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/sync_conflict_resolution_entry_view.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_conflict_view.g.dart';

/// SyncConflictView
///
/// Properties:
/// * [conflictVersion]
/// * [conflictId]
/// * [intentId]
/// * [operationId]
/// * [recordId]
/// * [conflictClass]
/// * [authoredVersion]
/// * [serverVersion]
/// * [serverUpdatedAt]
/// * [state]
/// * [resolutionVersion]
/// * [resolutions]
@BuiltValue()
abstract class SyncConflictView
    implements Built<SyncConflictView, SyncConflictViewBuilder> {
  @BuiltValueField(wireName: r'conflict_version')
  SyncConflictViewConflictVersionEnum get conflictVersion;
  // enum conflictVersionEnum {  FR-021.v1,  };

  @BuiltValueField(wireName: r'conflict_id')
  String get conflictId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  @BuiltValueField(wireName: r'conflict_class')
  String get conflictClass;

  @BuiltValueField(wireName: r'authored_version')
  BuiltMap<String, JsonObject?> get authoredVersion;

  @BuiltValueField(wireName: r'server_version')
  BuiltMap<String, JsonObject?>? get serverVersion;

  @BuiltValueField(wireName: r'server_updated_at')
  DateTime? get serverUpdatedAt;

  @BuiltValueField(wireName: r'state')
  SyncConflictViewStateEnum get state;
  // enum stateEnum {  OPEN,  RESOLVED,  };

  @BuiltValueField(wireName: r'resolution_version')
  int get resolutionVersion;

  @BuiltValueField(wireName: r'resolutions')
  BuiltList<SyncConflictResolutionEntryView> get resolutions;

  SyncConflictView._();

  factory SyncConflictView([void updates(SyncConflictViewBuilder b)]) =
      _$SyncConflictView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncConflictViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncConflictView> get serializer =>
      _$SyncConflictViewSerializer();
}

class _$SyncConflictViewSerializer
    implements PrimitiveSerializer<SyncConflictView> {
  @override
  final Iterable<Type> types = const [SyncConflictView, _$SyncConflictView];

  @override
  final String wireName = r'SyncConflictView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncConflictView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'conflict_version';
    yield serializers.serialize(
      object.conflictVersion,
      specifiedType: const FullType(SyncConflictViewConflictVersionEnum),
    );
    yield r'conflict_id';
    yield serializers.serialize(
      object.conflictId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    yield r'conflict_class';
    yield serializers.serialize(
      object.conflictClass,
      specifiedType: const FullType(String),
    );
    yield r'authored_version';
    yield serializers.serialize(
      object.authoredVersion,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'server_version';
    yield object.serverVersion == null
        ? null
        : serializers.serialize(
            object.serverVersion,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
    yield r'server_updated_at';
    yield object.serverUpdatedAt == null
        ? null
        : serializers.serialize(
            object.serverUpdatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SyncConflictViewStateEnum),
    );
    yield r'resolution_version';
    yield serializers.serialize(
      object.resolutionVersion,
      specifiedType: const FullType(int),
    );
    yield r'resolutions';
    yield serializers.serialize(
      object.resolutions,
      specifiedType: const FullType(BuiltList, [
        FullType(SyncConflictResolutionEntryView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncConflictView object, {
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
    required SyncConflictViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'conflict_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncConflictViewConflictVersionEnum,
                    ),
                  )
                  as SyncConflictViewConflictVersionEnum;
          result.conflictVersion = valueDes;
          break;
        case r'conflict_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conflictId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordId = valueDes;
          break;
        case r'conflict_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conflictClass = valueDes;
          break;
        case r'authored_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.authoredVersion.replace(valueDes);
          break;
        case r'server_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.serverVersion.replace(valueDes);
          break;
        case r'server_updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.serverUpdatedAt = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SyncConflictViewStateEnum),
                  )
                  as SyncConflictViewStateEnum;
          result.state = valueDes;
          break;
        case r'resolution_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resolutionVersion = valueDes;
          break;
        case r'resolutions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SyncConflictResolutionEntryView),
                    ]),
                  )
                  as BuiltList<SyncConflictResolutionEntryView>;
          result.resolutions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncConflictView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncConflictViewBuilder();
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

class SyncConflictViewConflictVersionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FR-021.v1')
  static const SyncConflictViewConflictVersionEnum fR021PeriodV1 =
      _$syncConflictViewConflictVersionEnum_fR021PeriodV1;

  static Serializer<SyncConflictViewConflictVersionEnum> get serializer =>
      _$syncConflictViewConflictVersionEnumSerializer;

  const SyncConflictViewConflictVersionEnum._(String name) : super(name);

  static BuiltSet<SyncConflictViewConflictVersionEnum> get values =>
      _$syncConflictViewConflictVersionEnumValues;
  static SyncConflictViewConflictVersionEnum valueOf(String name) =>
      _$syncConflictViewConflictVersionEnumValueOf(name);
}

class SyncConflictViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const SyncConflictViewStateEnum OPEN =
      _$syncConflictViewStateEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'RESOLVED')
  static const SyncConflictViewStateEnum RESOLVED =
      _$syncConflictViewStateEnum_RESOLVED;

  static Serializer<SyncConflictViewStateEnum> get serializer =>
      _$syncConflictViewStateEnumSerializer;

  const SyncConflictViewStateEnum._(String name) : super(name);

  static BuiltSet<SyncConflictViewStateEnum> get values =>
      _$syncConflictViewStateEnumValues;
  static SyncConflictViewStateEnum valueOf(String name) =>
      _$syncConflictViewStateEnumValueOf(name);
}
