//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/profile_choice_page_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'operator_choices_controller_profiles200_response.g.dart';

/// OperatorChoicesControllerProfiles200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class OperatorChoicesControllerProfiles200Response
    implements
        Built<OperatorChoicesControllerProfiles200Response,
            OperatorChoicesControllerProfiles200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ProfileChoicePageView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  OperatorChoicesControllerProfiles200Response._();

  factory OperatorChoicesControllerProfiles200Response(
          [void updates(
              OperatorChoicesControllerProfiles200ResponseBuilder b)]) =
      _$OperatorChoicesControllerProfiles200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          OperatorChoicesControllerProfiles200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OperatorChoicesControllerProfiles200Response>
      get serializer =>
          _$OperatorChoicesControllerProfiles200ResponseSerializer();
}

class _$OperatorChoicesControllerProfiles200ResponseSerializer
    implements
        PrimitiveSerializer<OperatorChoicesControllerProfiles200Response> {
  @override
  final Iterable<Type> types = const [
    OperatorChoicesControllerProfiles200Response,
    _$OperatorChoicesControllerProfiles200Response
  ];

  @override
  final String wireName = r'OperatorChoicesControllerProfiles200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OperatorChoicesControllerProfiles200Response object, {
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
      specifiedType: const FullType(ProfileChoicePageView),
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
    OperatorChoicesControllerProfiles200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required OperatorChoicesControllerProfiles200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ProfileChoicePageView),
          ) as ProfileChoicePageView;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  OperatorChoicesControllerProfiles200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OperatorChoicesControllerProfiles200ResponseBuilder();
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
