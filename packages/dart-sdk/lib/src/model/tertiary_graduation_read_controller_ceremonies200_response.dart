//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tertiary_graduation_ceremony_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_read_controller_ceremonies200_response.g.dart';

/// TertiaryGraduationReadControllerCeremonies200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TertiaryGraduationReadControllerCeremonies200Response
    implements
        Built<
          TertiaryGraduationReadControllerCeremonies200Response,
          TertiaryGraduationReadControllerCeremonies200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TertiaryGraduationCeremonyPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TertiaryGraduationReadControllerCeremonies200Response._();

  factory TertiaryGraduationReadControllerCeremonies200Response([
    void updates(
      TertiaryGraduationReadControllerCeremonies200ResponseBuilder b,
    ),
  ]) = _$TertiaryGraduationReadControllerCeremonies200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TertiaryGraduationReadControllerCeremonies200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationReadControllerCeremonies200Response>
  get serializer =>
      _$TertiaryGraduationReadControllerCeremonies200ResponseSerializer();
}

class _$TertiaryGraduationReadControllerCeremonies200ResponseSerializer
    implements
        PrimitiveSerializer<
          TertiaryGraduationReadControllerCeremonies200Response
        > {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationReadControllerCeremonies200Response,
    _$TertiaryGraduationReadControllerCeremonies200Response,
  ];

  @override
  final String wireName =
      r'TertiaryGraduationReadControllerCeremonies200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationReadControllerCeremonies200Response object, {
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
      specifiedType: const FullType(TertiaryGraduationCeremonyPageDto),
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
    TertiaryGraduationReadControllerCeremonies200Response object, {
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
    required TertiaryGraduationReadControllerCeremonies200ResponseBuilder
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
                      TertiaryGraduationCeremonyPageDto,
                    ),
                  )
                  as TertiaryGraduationCeremonyPageDto;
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
  TertiaryGraduationReadControllerCeremonies200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TertiaryGraduationReadControllerCeremonies200ResponseBuilder();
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
