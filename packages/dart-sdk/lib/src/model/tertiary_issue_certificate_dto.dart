//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_issue_certificate_dto.g.dart';

/// TertiaryIssueCertificateDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [awardId] - The authoritative award version to certify
/// * [supersedesId] - The certificate this issue supersedes (a corrected award)
@BuiltValue()
abstract class TertiaryIssueCertificateDto
    implements
        Built<TertiaryIssueCertificateDto, TertiaryIssueCertificateDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The authoritative award version to certify
  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  /// The certificate this issue supersedes (a corrected award)
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryIssueCertificateDto._();

  factory TertiaryIssueCertificateDto([
    void updates(TertiaryIssueCertificateDtoBuilder b),
  ]) = _$TertiaryIssueCertificateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryIssueCertificateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryIssueCertificateDto> get serializer =>
      _$TertiaryIssueCertificateDtoSerializer();
}

class _$TertiaryIssueCertificateDtoSerializer
    implements PrimitiveSerializer<TertiaryIssueCertificateDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryIssueCertificateDto,
    _$TertiaryIssueCertificateDto,
  ];

  @override
  final String wireName = r'TertiaryIssueCertificateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryIssueCertificateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'award_id';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryIssueCertificateDto object, {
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
    required TertiaryIssueCertificateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'award_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryIssueCertificateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryIssueCertificateDtoBuilder();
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
