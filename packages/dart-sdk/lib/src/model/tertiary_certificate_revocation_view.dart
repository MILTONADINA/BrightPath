//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_certificate_revocation_view.g.dart';

/// TertiaryCertificateRevocationView
///
/// Properties:
/// * [id]
/// * [revoked]
/// * [replayed]
@BuiltValue()
abstract class TertiaryCertificateRevocationView
    implements
        Built<
          TertiaryCertificateRevocationView,
          TertiaryCertificateRevocationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'revoked')
  bool get revoked;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryCertificateRevocationView._();

  factory TertiaryCertificateRevocationView([
    void updates(TertiaryCertificateRevocationViewBuilder b),
  ]) = _$TertiaryCertificateRevocationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCertificateRevocationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCertificateRevocationView> get serializer =>
      _$TertiaryCertificateRevocationViewSerializer();
}

class _$TertiaryCertificateRevocationViewSerializer
    implements PrimitiveSerializer<TertiaryCertificateRevocationView> {
  @override
  final Iterable<Type> types = const [
    TertiaryCertificateRevocationView,
    _$TertiaryCertificateRevocationView,
  ];

  @override
  final String wireName = r'TertiaryCertificateRevocationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCertificateRevocationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'revoked';
    yield serializers.serialize(
      object.revoked,
      specifiedType: const FullType(bool),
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
    TertiaryCertificateRevocationView object, {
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
    required TertiaryCertificateRevocationViewBuilder result,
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
        case r'revoked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.revoked = valueDes;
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
  TertiaryCertificateRevocationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCertificateRevocationViewBuilder();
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
