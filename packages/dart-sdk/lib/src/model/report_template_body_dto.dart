//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'report_template_body_dto.g.dart';

/// ReportTemplateBodyDto
///
/// Properties:
/// * [name]
/// * [description]
/// * [reportType]
/// * [queryConfig]
/// * [visualizationConfig]
/// * [filters]
/// * [isPublic]
@BuiltValue()
abstract class ReportTemplateBodyDto
    implements Built<ReportTemplateBodyDto, ReportTemplateBodyDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'report_type')
  String? get reportType;

  @BuiltValueField(wireName: r'query_config')
  JsonObject? get queryConfig;

  @BuiltValueField(wireName: r'visualization_config')
  JsonObject? get visualizationConfig;

  @BuiltValueField(wireName: r'filters')
  JsonObject? get filters;

  @BuiltValueField(wireName: r'is_public')
  bool? get isPublic;

  ReportTemplateBodyDto._();

  factory ReportTemplateBodyDto([
    void updates(ReportTemplateBodyDtoBuilder b),
  ]) = _$ReportTemplateBodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReportTemplateBodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReportTemplateBodyDto> get serializer =>
      _$ReportTemplateBodyDtoSerializer();
}

class _$ReportTemplateBodyDtoSerializer
    implements PrimitiveSerializer<ReportTemplateBodyDto> {
  @override
  final Iterable<Type> types = const [
    ReportTemplateBodyDto,
    _$ReportTemplateBodyDto,
  ];

  @override
  final String wireName = r'ReportTemplateBodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReportTemplateBodyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.reportType != null) {
      yield r'report_type';
      yield serializers.serialize(
        object.reportType,
        specifiedType: const FullType(String),
      );
    }
    if (object.queryConfig != null) {
      yield r'query_config';
      yield serializers.serialize(
        object.queryConfig,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.visualizationConfig != null) {
      yield r'visualization_config';
      yield serializers.serialize(
        object.visualizationConfig,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.filters != null) {
      yield r'filters';
      yield serializers.serialize(
        object.filters,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.isPublic != null) {
      yield r'is_public';
      yield serializers.serialize(
        object.isPublic,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ReportTemplateBodyDto object, {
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
    required ReportTemplateBodyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'report_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reportType = valueDes;
          break;
        case r'query_config':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.queryConfig = valueDes;
          break;
        case r'visualization_config':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.visualizationConfig = valueDes;
          break;
        case r'filters':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.filters = valueDes;
          break;
        case r'is_public':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPublic = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReportTemplateBodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReportTemplateBodyDtoBuilder();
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
