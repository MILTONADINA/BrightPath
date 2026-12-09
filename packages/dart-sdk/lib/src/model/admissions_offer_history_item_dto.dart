//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_offer_history_item_dto.g.dart';

/// AdmissionsOfferHistoryItemDto
///
/// Properties:
/// * [id]
/// * [offerVersion]
/// * [offerState]
/// * [termsVersion]
/// * [expiresAt]
/// * [localDeadline]
/// * [supersededAt]
/// * [expiredAt]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsOfferHistoryItemDto
    implements
        Built<
          AdmissionsOfferHistoryItemDto,
          AdmissionsOfferHistoryItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offer_version')
  num get offerVersion;

  @BuiltValueField(wireName: r'offer_state')
  String get offerState;

  @BuiltValueField(wireName: r'terms_version')
  String get termsVersion;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'local_deadline')
  Date get localDeadline;

  @BuiltValueField(wireName: r'superseded_at')
  DateTime? get supersededAt;

  @BuiltValueField(wireName: r'expired_at')
  DateTime? get expiredAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsOfferHistoryItemDto._();

  factory AdmissionsOfferHistoryItemDto([
    void updates(AdmissionsOfferHistoryItemDtoBuilder b),
  ]) = _$AdmissionsOfferHistoryItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsOfferHistoryItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsOfferHistoryItemDto> get serializer =>
      _$AdmissionsOfferHistoryItemDtoSerializer();
}

class _$AdmissionsOfferHistoryItemDtoSerializer
    implements PrimitiveSerializer<AdmissionsOfferHistoryItemDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsOfferHistoryItemDto,
    _$AdmissionsOfferHistoryItemDto,
  ];

  @override
  final String wireName = r'AdmissionsOfferHistoryItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsOfferHistoryItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(num),
    );
    yield r'offer_state';
    yield serializers.serialize(
      object.offerState,
      specifiedType: const FullType(String),
    );
    yield r'terms_version';
    yield serializers.serialize(
      object.termsVersion,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'local_deadline';
    yield serializers.serialize(
      object.localDeadline,
      specifiedType: const FullType(Date),
    );
    yield r'superseded_at';
    yield object.supersededAt == null
        ? null
        : serializers.serialize(
            object.supersededAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'expired_at';
    yield object.expiredAt == null
        ? null
        : serializers.serialize(
            object.expiredAt,
            specifiedType: const FullType.nullable(DateTime),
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
    AdmissionsOfferHistoryItemDto object, {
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
    required AdmissionsOfferHistoryItemDtoBuilder result,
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
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offerVersion = valueDes;
          break;
        case r'offer_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offerState = valueDes;
          break;
        case r'terms_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsVersion = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'local_deadline':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.localDeadline = valueDes;
          break;
        case r'superseded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.supersededAt = valueDes;
          break;
        case r'expired_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiredAt = valueDes;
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
  AdmissionsOfferHistoryItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsOfferHistoryItemDtoBuilder();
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
