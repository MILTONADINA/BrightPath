//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/university_tertiary_waitlist_offer_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_waitlist_controller_offer200_response.g.dart';

/// UniversityTertiaryWaitlistControllerOffer200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityTertiaryWaitlistControllerOffer200Response
    implements
        Built<
          UniversityTertiaryWaitlistControllerOffer200Response,
          UniversityTertiaryWaitlistControllerOffer200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  UniversityTertiaryWaitlistOfferView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityTertiaryWaitlistControllerOffer200Response._();

  factory UniversityTertiaryWaitlistControllerOffer200Response([
    void updates(UniversityTertiaryWaitlistControllerOffer200ResponseBuilder b),
  ]) = _$UniversityTertiaryWaitlistControllerOffer200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityTertiaryWaitlistControllerOffer200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryWaitlistControllerOffer200Response>
  get serializer =>
      _$UniversityTertiaryWaitlistControllerOffer200ResponseSerializer();
}

class _$UniversityTertiaryWaitlistControllerOffer200ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityTertiaryWaitlistControllerOffer200Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryWaitlistControllerOffer200Response,
    _$UniversityTertiaryWaitlistControllerOffer200Response,
  ];

  @override
  final String wireName =
      r'UniversityTertiaryWaitlistControllerOffer200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryWaitlistControllerOffer200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(UniversityTertiaryWaitlistOfferView),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryWaitlistControllerOffer200Response object, {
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
    required UniversityTertiaryWaitlistControllerOffer200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryWaitlistOfferView,
                    ),
                  )
                  as UniversityTertiaryWaitlistOfferView;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryWaitlistControllerOffer200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityTertiaryWaitlistControllerOffer200ResponseBuilder();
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
