//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/school_institution_type_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_institution_type_controller_pick201_response.g.dart';

/// SchoolInstitutionTypeControllerPick201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SchoolInstitutionTypeControllerPick201Response
    implements
        Built<SchoolInstitutionTypeControllerPick201Response,
            SchoolInstitutionTypeControllerPick201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SchoolInstitutionTypeViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SchoolInstitutionTypeControllerPick201Response._();

  factory SchoolInstitutionTypeControllerPick201Response(
          [void updates(
              SchoolInstitutionTypeControllerPick201ResponseBuilder b)]) =
      _$SchoolInstitutionTypeControllerPick201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          SchoolInstitutionTypeControllerPick201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolInstitutionTypeControllerPick201Response>
      get serializer =>
          _$SchoolInstitutionTypeControllerPick201ResponseSerializer();
}

class _$SchoolInstitutionTypeControllerPick201ResponseSerializer
    implements
        PrimitiveSerializer<SchoolInstitutionTypeControllerPick201Response> {
  @override
  final Iterable<Type> types = const [
    SchoolInstitutionTypeControllerPick201Response,
    _$SchoolInstitutionTypeControllerPick201Response
  ];

  @override
  final String wireName = r'SchoolInstitutionTypeControllerPick201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolInstitutionTypeControllerPick201Response object, {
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
      specifiedType: const FullType(SchoolInstitutionTypeViewDto),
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
    SchoolInstitutionTypeControllerPick201Response object, {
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
    required SchoolInstitutionTypeControllerPick201ResponseBuilder result,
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
            specifiedType: const FullType(SchoolInstitutionTypeViewDto),
          ) as SchoolInstitutionTypeViewDto;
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
  SchoolInstitutionTypeControllerPick201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolInstitutionTypeControllerPick201ResponseBuilder();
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
