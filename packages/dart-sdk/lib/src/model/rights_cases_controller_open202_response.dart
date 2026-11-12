//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/privacy_rights_intake_acknowledgement_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rights_cases_controller_open202_response.g.dart';

/// RightsCasesControllerOpen202Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RightsCasesControllerOpen202Response
    implements
        Built<
          RightsCasesControllerOpen202Response,
          RightsCasesControllerOpen202ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  PrivacyRightsIntakeAcknowledgementDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RightsCasesControllerOpen202Response._();

  factory RightsCasesControllerOpen202Response([
    void updates(RightsCasesControllerOpen202ResponseBuilder b),
  ]) = _$RightsCasesControllerOpen202Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RightsCasesControllerOpen202ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RightsCasesControllerOpen202Response> get serializer =>
      _$RightsCasesControllerOpen202ResponseSerializer();
}

class _$RightsCasesControllerOpen202ResponseSerializer
    implements PrimitiveSerializer<RightsCasesControllerOpen202Response> {
  @override
  final Iterable<Type> types = const [
    RightsCasesControllerOpen202Response,
    _$RightsCasesControllerOpen202Response,
  ];

  @override
  final String wireName = r'RightsCasesControllerOpen202Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RightsCasesControllerOpen202Response object, {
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
      specifiedType: const FullType(PrivacyRightsIntakeAcknowledgementDto),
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
    RightsCasesControllerOpen202Response object, {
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
    required RightsCasesControllerOpen202ResponseBuilder result,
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
            specifiedType: const FullType(
              PrivacyRightsIntakeAcknowledgementDto,
            ),
          ) as PrivacyRightsIntakeAcknowledgementDto;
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
  RightsCasesControllerOpen202Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RightsCasesControllerOpen202ResponseBuilder();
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
