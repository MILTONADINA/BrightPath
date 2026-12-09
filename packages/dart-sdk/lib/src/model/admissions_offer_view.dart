//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_offer_view.g.dart';

/// AdmissionsOfferView
///
/// Properties:
/// * [id]
/// * [decisionId]
/// * [applicationId]
/// * [offerVersion]
/// * [termsVersion]
/// * [expiresAt]
/// * [localDeadline] - The school-local deadline date (a `date` column) sent as its UTC-midnight instant
/// * [offerState]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsOfferView
    implements Built<AdmissionsOfferView, AdmissionsOfferViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'offer_version')
  int get offerVersion;

  @BuiltValueField(wireName: r'terms_version')
  String get termsVersion;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// The school-local deadline date (a `date` column) sent as its UTC-midnight instant
  @BuiltValueField(wireName: r'local_deadline')
  DateTime get localDeadline;

  @BuiltValueField(wireName: r'offer_state')
  String get offerState;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsOfferView._();

  factory AdmissionsOfferView([void updates(AdmissionsOfferViewBuilder b)]) =
      _$AdmissionsOfferView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsOfferViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsOfferView> get serializer =>
      _$AdmissionsOfferViewSerializer();
}

class _$AdmissionsOfferViewSerializer
    implements PrimitiveSerializer<AdmissionsOfferView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsOfferView,
    _$AdmissionsOfferView,
  ];

  @override
  final String wireName = r'AdmissionsOfferView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsOfferView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(int),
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
      specifiedType: const FullType(DateTime),
    );
    yield r'offer_state';
    yield serializers.serialize(
      object.offerState,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    AdmissionsOfferView object, {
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
    required AdmissionsOfferViewBuilder result,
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
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.offerVersion = valueDes;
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
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.localDeadline = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
  AdmissionsOfferView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsOfferViewBuilder();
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
