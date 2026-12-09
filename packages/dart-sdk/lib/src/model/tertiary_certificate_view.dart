//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_certificate_view.g.dart';

/// TertiaryCertificateView
///
/// Properties:
/// * [id]
/// * [awardId]
/// * [awardVersionNo]
/// * [contentJson] - Exact canonical certificate bytes (JSON text)
/// * [contentSha256]
/// * [signature]
/// * [issuerRef]
/// * [supersedesId]
/// * [replayed]
@BuiltValue()
abstract class TertiaryCertificateView
    implements Built<TertiaryCertificateView, TertiaryCertificateViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  @BuiltValueField(wireName: r'award_version_no')
  int get awardVersionNo;

  /// Exact canonical certificate bytes (JSON text)
  @BuiltValueField(wireName: r'content_json')
  String get contentJson;

  @BuiltValueField(wireName: r'content_sha256')
  String get contentSha256;

  @BuiltValueField(wireName: r'signature')
  String get signature;

  @BuiltValueField(wireName: r'issuer_ref')
  String get issuerRef;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryCertificateView._();

  factory TertiaryCertificateView([
    void updates(TertiaryCertificateViewBuilder b),
  ]) = _$TertiaryCertificateView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCertificateViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCertificateView> get serializer =>
      _$TertiaryCertificateViewSerializer();
}

class _$TertiaryCertificateViewSerializer
    implements PrimitiveSerializer<TertiaryCertificateView> {
  @override
  final Iterable<Type> types = const [
    TertiaryCertificateView,
    _$TertiaryCertificateView,
  ];

  @override
  final String wireName = r'TertiaryCertificateView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCertificateView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'award_id';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'award_version_no';
    yield serializers.serialize(
      object.awardVersionNo,
      specifiedType: const FullType(int),
    );
    yield r'content_json';
    yield serializers.serialize(
      object.contentJson,
      specifiedType: const FullType(String),
    );
    yield r'content_sha256';
    yield serializers.serialize(
      object.contentSha256,
      specifiedType: const FullType(String),
    );
    yield r'signature';
    yield serializers.serialize(
      object.signature,
      specifiedType: const FullType(String),
    );
    yield r'issuer_ref';
    yield serializers.serialize(
      object.issuerRef,
      specifiedType: const FullType(String),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryCertificateView object, {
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
    required TertiaryCertificateViewBuilder result,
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
        case r'award_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'award_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.awardVersionNo = valueDes;
          break;
        case r'content_json':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentJson = valueDes;
          break;
        case r'content_sha256':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentSha256 = valueDes;
          break;
        case r'signature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signature = valueDes;
          break;
        case r'issuer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerRef = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryCertificateView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCertificateViewBuilder();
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
