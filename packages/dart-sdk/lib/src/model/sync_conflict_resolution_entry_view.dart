//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_conflict_resolution_entry_view.g.dart';

/// SyncConflictResolutionEntryView
///
/// Properties:
/// * [resolutionVersion]
/// * [action]
/// * [resolverId]
/// * [intentId]
/// * [authoredVersion]
/// * [serverVersion]
/// * [resolvedAt]
@BuiltValue()
abstract class SyncConflictResolutionEntryView
    implements
        Built<
          SyncConflictResolutionEntryView,
          SyncConflictResolutionEntryViewBuilder
        > {
  @BuiltValueField(wireName: r'resolution_version')
  int get resolutionVersion;

  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'resolver_id')
  String get resolverId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'authored_version')
  BuiltMap<String, JsonObject?> get authoredVersion;

  @BuiltValueField(wireName: r'server_version')
  BuiltMap<String, JsonObject?>? get serverVersion;

  @BuiltValueField(wireName: r'resolved_at')
  DateTime get resolvedAt;

  SyncConflictResolutionEntryView._();

  factory SyncConflictResolutionEntryView([
    void updates(SyncConflictResolutionEntryViewBuilder b),
  ]) = _$SyncConflictResolutionEntryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncConflictResolutionEntryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncConflictResolutionEntryView> get serializer =>
      _$SyncConflictResolutionEntryViewSerializer();
}

class _$SyncConflictResolutionEntryViewSerializer
    implements PrimitiveSerializer<SyncConflictResolutionEntryView> {
  @override
  final Iterable<Type> types = const [
    SyncConflictResolutionEntryView,
    _$SyncConflictResolutionEntryView,
  ];

  @override
  final String wireName = r'SyncConflictResolutionEntryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncConflictResolutionEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resolution_version';
    yield serializers.serialize(
      object.resolutionVersion,
      specifiedType: const FullType(int),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'resolver_id';
    yield serializers.serialize(
      object.resolverId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    yield r'resolved_at';
    yield serializers.serialize(
      object.resolvedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncConflictResolutionEntryView object, {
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
    required SyncConflictResolutionEntryViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'resolution_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resolutionVersion = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'resolver_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolverId = valueDes;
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
        case r'resolved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.resolvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncConflictResolutionEntryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncConflictResolutionEntryViewBuilder();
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
