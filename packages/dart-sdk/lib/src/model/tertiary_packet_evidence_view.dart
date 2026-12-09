//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_packet_evidence_view.g.dart';

/// TertiaryPacketEvidenceView
///
/// Properties:
/// * [evidenceId]
/// * [kind]
/// * [sha256]
/// * [fields] - Only the reviewer-allowlisted evidence fields
@BuiltValue()
abstract class TertiaryPacketEvidenceView
    implements
        Built<TertiaryPacketEvidenceView, TertiaryPacketEvidenceViewBuilder> {
  @BuiltValueField(wireName: r'evidence_id')
  String get evidenceId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'sha256')
  String get sha256;

  /// Only the reviewer-allowlisted evidence fields
  @BuiltValueField(wireName: r'fields')
  BuiltMap<String, JsonObject?> get fields;

  TertiaryPacketEvidenceView._();

  factory TertiaryPacketEvidenceView([
    void updates(TertiaryPacketEvidenceViewBuilder b),
  ]) = _$TertiaryPacketEvidenceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryPacketEvidenceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryPacketEvidenceView> get serializer =>
      _$TertiaryPacketEvidenceViewSerializer();
}

class _$TertiaryPacketEvidenceViewSerializer
    implements PrimitiveSerializer<TertiaryPacketEvidenceView> {
  @override
  final Iterable<Type> types = const [
    TertiaryPacketEvidenceView,
    _$TertiaryPacketEvidenceView,
  ];

  @override
  final String wireName = r'TertiaryPacketEvidenceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryPacketEvidenceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evidence_id';
    yield serializers.serialize(
      object.evidenceId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'sha256';
    yield serializers.serialize(
      object.sha256,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryPacketEvidenceView object, {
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
    required TertiaryPacketEvidenceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'evidence_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'sha256':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sha256 = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.fields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryPacketEvidenceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryPacketEvidenceViewBuilder();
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
