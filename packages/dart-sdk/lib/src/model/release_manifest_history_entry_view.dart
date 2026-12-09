//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_manifest_history_entry_view.g.dart';

/// ReleaseManifestHistoryEntryView
///
/// Properties:
/// * [fromState]
/// * [toState]
/// * [receiptDigest]
/// * [createdAt]
@BuiltValue()
abstract class ReleaseManifestHistoryEntryView
    implements
        Built<
          ReleaseManifestHistoryEntryView,
          ReleaseManifestHistoryEntryViewBuilder
        > {
  @BuiltValueField(wireName: r'from_state')
  String? get fromState;

  @BuiltValueField(wireName: r'to_state')
  String get toState;

  @BuiltValueField(wireName: r'receipt_digest')
  String get receiptDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ReleaseManifestHistoryEntryView._();

  factory ReleaseManifestHistoryEntryView([
    void updates(ReleaseManifestHistoryEntryViewBuilder b),
  ]) = _$ReleaseManifestHistoryEntryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseManifestHistoryEntryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseManifestHistoryEntryView> get serializer =>
      _$ReleaseManifestHistoryEntryViewSerializer();
}

class _$ReleaseManifestHistoryEntryViewSerializer
    implements PrimitiveSerializer<ReleaseManifestHistoryEntryView> {
  @override
  final Iterable<Type> types = const [
    ReleaseManifestHistoryEntryView,
    _$ReleaseManifestHistoryEntryView,
  ];

  @override
  final String wireName = r'ReleaseManifestHistoryEntryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseManifestHistoryEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'from_state';
    yield object.fromState == null
        ? null
        : serializers.serialize(
            object.fromState,
            specifiedType: const FullType.nullable(String),
          );
    yield r'to_state';
    yield serializers.serialize(
      object.toState,
      specifiedType: const FullType(String),
    );
    yield r'receipt_digest';
    yield serializers.serialize(
      object.receiptDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseManifestHistoryEntryView object, {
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
    required ReleaseManifestHistoryEntryViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'from_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fromState = valueDes;
          break;
        case r'to_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toState = valueDes;
          break;
        case r'receipt_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptDigest = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseManifestHistoryEntryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseManifestHistoryEntryViewBuilder();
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
