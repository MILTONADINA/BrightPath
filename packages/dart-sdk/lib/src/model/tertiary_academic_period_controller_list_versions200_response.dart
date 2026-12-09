//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_tertiary_academic_period_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_academic_period_controller_list_versions200_response.g.dart';

/// TertiaryAcademicPeriodControllerListVersions200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TertiaryAcademicPeriodControllerListVersions200Response
    implements
        Built<
          TertiaryAcademicPeriodControllerListVersions200Response,
          TertiaryAcademicPeriodControllerListVersions200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<UniversityTertiaryAcademicPeriodVersionView> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TertiaryAcademicPeriodControllerListVersions200Response._();

  factory TertiaryAcademicPeriodControllerListVersions200Response([
    void updates(
      TertiaryAcademicPeriodControllerListVersions200ResponseBuilder b,
    ),
  ]) = _$TertiaryAcademicPeriodControllerListVersions200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TertiaryAcademicPeriodControllerListVersions200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAcademicPeriodControllerListVersions200Response>
  get serializer =>
      _$TertiaryAcademicPeriodControllerListVersions200ResponseSerializer();
}

class _$TertiaryAcademicPeriodControllerListVersions200ResponseSerializer
    implements
        PrimitiveSerializer<
          TertiaryAcademicPeriodControllerListVersions200Response
        > {
  @override
  final Iterable<Type> types = const [
    TertiaryAcademicPeriodControllerListVersions200Response,
    _$TertiaryAcademicPeriodControllerListVersions200Response,
  ];

  @override
  final String wireName =
      r'TertiaryAcademicPeriodControllerListVersions200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAcademicPeriodControllerListVersions200Response object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityTertiaryAcademicPeriodVersionView),
      ]),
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
    TertiaryAcademicPeriodControllerListVersions200Response object, {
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
    required TertiaryAcademicPeriodControllerListVersions200ResponseBuilder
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityTertiaryAcademicPeriodVersionView),
                    ]),
                  )
                  as BuiltList<UniversityTertiaryAcademicPeriodVersionView>;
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
  TertiaryAcademicPeriodControllerListVersions200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TertiaryAcademicPeriodControllerListVersions200ResponseBuilder();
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
