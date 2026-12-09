//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_certificate_verification_view.g.dart';

/// TertiaryCertificateVerificationView
///
/// Properties:
/// * [result]
/// * [issuerRef]
/// * [awardDate] - Award date stated by the certificate content
/// * [awardVersion]
@BuiltValue()
abstract class TertiaryCertificateVerificationView
    implements
        Built<
          TertiaryCertificateVerificationView,
          TertiaryCertificateVerificationViewBuilder
        > {
  @BuiltValueField(wireName: r'result')
  TertiaryCertificateVerificationViewResultEnum get result;
  // enum resultEnum {  valid,  superseded,  revoked,  issuer_revoked,  invalid,  unavailable,  not_found,  };

  @BuiltValueField(wireName: r'issuer_ref')
  String? get issuerRef;

  /// Award date stated by the certificate content
  @BuiltValueField(wireName: r'award_date')
  String? get awardDate;

  @BuiltValueField(wireName: r'award_version')
  int? get awardVersion;

  TertiaryCertificateVerificationView._();

  factory TertiaryCertificateVerificationView([
    void updates(TertiaryCertificateVerificationViewBuilder b),
  ]) = _$TertiaryCertificateVerificationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCertificateVerificationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCertificateVerificationView> get serializer =>
      _$TertiaryCertificateVerificationViewSerializer();
}

class _$TertiaryCertificateVerificationViewSerializer
    implements PrimitiveSerializer<TertiaryCertificateVerificationView> {
  @override
  final Iterable<Type> types = const [
    TertiaryCertificateVerificationView,
    _$TertiaryCertificateVerificationView,
  ];

  @override
  final String wireName = r'TertiaryCertificateVerificationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCertificateVerificationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(
        TertiaryCertificateVerificationViewResultEnum,
      ),
    );
    yield r'issuer_ref';
    yield object.issuerRef == null
        ? null
        : serializers.serialize(
            object.issuerRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'award_date';
    yield object.awardDate == null
        ? null
        : serializers.serialize(
            object.awardDate,
            specifiedType: const FullType.nullable(String),
          );
    yield r'award_version';
    yield object.awardVersion == null
        ? null
        : serializers.serialize(
            object.awardVersion,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryCertificateVerificationView object, {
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
    required TertiaryCertificateVerificationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryCertificateVerificationViewResultEnum,
                    ),
                  )
                  as TertiaryCertificateVerificationViewResultEnum;
          result.result = valueDes;
          break;
        case r'issuer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.issuerRef = valueDes;
          break;
        case r'award_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.awardDate = valueDes;
          break;
        case r'award_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.awardVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryCertificateVerificationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCertificateVerificationViewBuilder();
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

class TertiaryCertificateVerificationViewResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'valid')
  static const TertiaryCertificateVerificationViewResultEnum valid =
      _$tertiaryCertificateVerificationViewResultEnum_valid;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TertiaryCertificateVerificationViewResultEnum superseded =
      _$tertiaryCertificateVerificationViewResultEnum_superseded;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const TertiaryCertificateVerificationViewResultEnum revoked =
      _$tertiaryCertificateVerificationViewResultEnum_revoked;
  @BuiltValueEnumConst(wireName: r'issuer_revoked')
  static const TertiaryCertificateVerificationViewResultEnum issuerRevoked =
      _$tertiaryCertificateVerificationViewResultEnum_issuerRevoked;
  @BuiltValueEnumConst(wireName: r'invalid')
  static const TertiaryCertificateVerificationViewResultEnum invalid =
      _$tertiaryCertificateVerificationViewResultEnum_invalid;
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const TertiaryCertificateVerificationViewResultEnum unavailable =
      _$tertiaryCertificateVerificationViewResultEnum_unavailable;
  @BuiltValueEnumConst(wireName: r'not_found')
  static const TertiaryCertificateVerificationViewResultEnum notFound =
      _$tertiaryCertificateVerificationViewResultEnum_notFound;

  static Serializer<TertiaryCertificateVerificationViewResultEnum>
  get serializer => _$tertiaryCertificateVerificationViewResultEnumSerializer;

  const TertiaryCertificateVerificationViewResultEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryCertificateVerificationViewResultEnum> get values =>
      _$tertiaryCertificateVerificationViewResultEnumValues;
  static TertiaryCertificateVerificationViewResultEnum valueOf(String name) =>
      _$tertiaryCertificateVerificationViewResultEnumValueOf(name);
}
