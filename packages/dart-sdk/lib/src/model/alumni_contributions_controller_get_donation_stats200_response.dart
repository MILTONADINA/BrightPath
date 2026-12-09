//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/alumni_contribution_donation_stats_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contributions_controller_get_donation_stats200_response.g.dart';

/// AlumniContributionsControllerGetDonationStats200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniContributionsControllerGetDonationStats200Response
    implements
        Built<
          AlumniContributionsControllerGetDonationStats200Response,
          AlumniContributionsControllerGetDonationStats200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniContributionDonationStatsDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniContributionsControllerGetDonationStats200Response._();

  factory AlumniContributionsControllerGetDonationStats200Response([
    void updates(
      AlumniContributionsControllerGetDonationStats200ResponseBuilder b,
    ),
  ]) = _$AlumniContributionsControllerGetDonationStats200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniContributionsControllerGetDonationStats200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionsControllerGetDonationStats200Response>
  get serializer =>
      _$AlumniContributionsControllerGetDonationStats200ResponseSerializer();
}

class _$AlumniContributionsControllerGetDonationStats200ResponseSerializer
    implements
        PrimitiveSerializer<
          AlumniContributionsControllerGetDonationStats200Response
        > {
  @override
  final Iterable<Type> types = const [
    AlumniContributionsControllerGetDonationStats200Response,
    _$AlumniContributionsControllerGetDonationStats200Response,
  ];

  @override
  final String wireName =
      r'AlumniContributionsControllerGetDonationStats200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionsControllerGetDonationStats200Response object, {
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
      specifiedType: const FullType(AlumniContributionDonationStatsDto),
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
    AlumniContributionsControllerGetDonationStats200Response object, {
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
    required AlumniContributionsControllerGetDonationStats200ResponseBuilder
    result,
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
                      AlumniContributionDonationStatsDto,
                    ),
                  )
                  as AlumniContributionDonationStatsDto;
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
  AlumniContributionsControllerGetDonationStats200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniContributionsControllerGetDonationStats200ResponseBuilder();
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
