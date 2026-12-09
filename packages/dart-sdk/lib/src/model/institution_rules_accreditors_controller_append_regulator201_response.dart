//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_rules_regulator_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_accreditors_controller_append_regulator201_response.g.dart';

/// InstitutionRulesAccreditorsControllerAppendRegulator201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class InstitutionRulesAccreditorsControllerAppendRegulator201Response
    implements
        Built<
          InstitutionRulesAccreditorsControllerAppendRegulator201Response,
          InstitutionRulesAccreditorsControllerAppendRegulator201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionRulesRegulatorVersionResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  InstitutionRulesAccreditorsControllerAppendRegulator201Response._();

  factory InstitutionRulesAccreditorsControllerAppendRegulator201Response([
    void updates(
      InstitutionRulesAccreditorsControllerAppendRegulator201ResponseBuilder b,
    ),
  ]) = _$InstitutionRulesAccreditorsControllerAppendRegulator201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    InstitutionRulesAccreditorsControllerAppendRegulator201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    InstitutionRulesAccreditorsControllerAppendRegulator201Response
  >
  get serializer =>
      _$InstitutionRulesAccreditorsControllerAppendRegulator201ResponseSerializer();
}

class _$InstitutionRulesAccreditorsControllerAppendRegulator201ResponseSerializer
    implements
        PrimitiveSerializer<
          InstitutionRulesAccreditorsControllerAppendRegulator201Response
        > {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesAccreditorsControllerAppendRegulator201Response,
    _$InstitutionRulesAccreditorsControllerAppendRegulator201Response,
  ];

  @override
  final String wireName =
      r'InstitutionRulesAccreditorsControllerAppendRegulator201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesAccreditorsControllerAppendRegulator201Response object, {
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
      specifiedType: const FullType(
        InstitutionRulesRegulatorVersionResponseDto,
      ),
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
    InstitutionRulesAccreditorsControllerAppendRegulator201Response object, {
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
    required InstitutionRulesAccreditorsControllerAppendRegulator201ResponseBuilder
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
                      InstitutionRulesRegulatorVersionResponseDto,
                    ),
                  )
                  as InstitutionRulesRegulatorVersionResponseDto;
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
  InstitutionRulesAccreditorsControllerAppendRegulator201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        InstitutionRulesAccreditorsControllerAppendRegulator201ResponseBuilder();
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
