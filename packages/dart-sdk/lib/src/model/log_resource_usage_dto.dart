//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'log_resource_usage_dto.g.dart';

/// LogResourceUsageDto
///
/// Properties:
/// * [action] - Action performed
/// * [metadata] - Free-form telemetry metadata (max 4096 bytes, depth 4, 50 entries)
@BuiltValue()
abstract class LogResourceUsageDto
    implements Built<LogResourceUsageDto, LogResourceUsageDtoBuilder> {
  /// Action performed
  @BuiltValueField(wireName: r'action')
  LogResourceUsageDtoActionEnum? get action;
  // enum actionEnum {  view,  download,  preview,  open,  print,  share,  copy,  };

  /// Free-form telemetry metadata (max 4096 bytes, depth 4, 50 entries)
  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?>? get metadata;

  LogResourceUsageDto._();

  factory LogResourceUsageDto([void updates(LogResourceUsageDtoBuilder b)]) =
      _$LogResourceUsageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LogResourceUsageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LogResourceUsageDto> get serializer =>
      _$LogResourceUsageDtoSerializer();
}

class _$LogResourceUsageDtoSerializer
    implements PrimitiveSerializer<LogResourceUsageDto> {
  @override
  final Iterable<Type> types = const [
    LogResourceUsageDto,
    _$LogResourceUsageDto,
  ];

  @override
  final String wireName = r'LogResourceUsageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LogResourceUsageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.action != null) {
      yield r'action';
      yield serializers.serialize(
        object.action,
        specifiedType: const FullType(LogResourceUsageDtoActionEnum),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LogResourceUsageDto object, {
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
    required LogResourceUsageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LogResourceUsageDtoActionEnum),
          ) as LogResourceUsageDtoActionEnum;
          result.action = valueDes;
          break;
        case r'metadata':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>;
          result.metadata.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LogResourceUsageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LogResourceUsageDtoBuilder();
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

class LogResourceUsageDtoActionEnum extends EnumClass {
  /// Action performed
  @BuiltValueEnumConst(wireName: r'view')
  static const LogResourceUsageDtoActionEnum view =
      _$logResourceUsageDtoActionEnum_view;

  /// Action performed
  @BuiltValueEnumConst(wireName: r'download')
  static const LogResourceUsageDtoActionEnum download =
      _$logResourceUsageDtoActionEnum_download;

  /// Action performed
  @BuiltValueEnumConst(wireName: r'preview')
  static const LogResourceUsageDtoActionEnum preview =
      _$logResourceUsageDtoActionEnum_preview;

  /// Action performed
  @BuiltValueEnumConst(wireName: r'open')
  static const LogResourceUsageDtoActionEnum open =
      _$logResourceUsageDtoActionEnum_open;

  /// Action performed
  @BuiltValueEnumConst(wireName: r'print')
  static const LogResourceUsageDtoActionEnum print =
      _$logResourceUsageDtoActionEnum_print;

  /// Action performed
  @BuiltValueEnumConst(wireName: r'share')
  static const LogResourceUsageDtoActionEnum share =
      _$logResourceUsageDtoActionEnum_share;

  /// Action performed
  @BuiltValueEnumConst(wireName: r'copy')
  static const LogResourceUsageDtoActionEnum copy =
      _$logResourceUsageDtoActionEnum_copy;

  static Serializer<LogResourceUsageDtoActionEnum> get serializer =>
      _$logResourceUsageDtoActionEnumSerializer;

  const LogResourceUsageDtoActionEnum._(String name) : super(name);

  static BuiltSet<LogResourceUsageDtoActionEnum> get values =>
      _$logResourceUsageDtoActionEnumValues;
  static LogResourceUsageDtoActionEnum valueOf(String name) =>
      _$logResourceUsageDtoActionEnumValueOf(name);
}
