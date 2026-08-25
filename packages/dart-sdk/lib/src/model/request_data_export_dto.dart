//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_data_export_dto.g.dart';

/// RequestDataExportDto
///
/// Properties:
/// * [userId] - User identifier
/// * [format] - Export format (e.g. json, csv)
@BuiltValue()
abstract class RequestDataExportDto
    implements Built<RequestDataExportDto, RequestDataExportDtoBuilder> {
  /// User identifier
  @BuiltValueField(wireName: r'userId')
  String get userId;

  /// Export format (e.g. json, csv)
  @BuiltValueField(wireName: r'format')
  String? get format;

  RequestDataExportDto._();

  factory RequestDataExportDto([void updates(RequestDataExportDtoBuilder b)]) =
      _$RequestDataExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestDataExportDtoBuilder b) => b..format = 'json';

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestDataExportDto> get serializer =>
      _$RequestDataExportDtoSerializer();
}

class _$RequestDataExportDtoSerializer
    implements PrimitiveSerializer<RequestDataExportDto> {
  @override
  final Iterable<Type> types = const [
    RequestDataExportDto,
    _$RequestDataExportDto,
  ];

  @override
  final String wireName = r'RequestDataExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestDataExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    if (object.format != null) {
      yield r'format';
      yield serializers.serialize(
        object.format,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RequestDataExportDto object, {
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
    required RequestDataExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.format = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RequestDataExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestDataExportDtoBuilder();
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
