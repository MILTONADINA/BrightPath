//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_dto_errors_database_performance_dto.dart';
import 'package:brightpath_api/src/model/api_dto_errors_database_function_health_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_database_health_response_dto.g.dart';

/// ApiDtoErrorsDatabaseHealthResponseDto
///
/// Properties:
/// * [isHealthy]
/// * [connectivity]
/// * [functions]
/// * [performance]
/// * [lastChecked]
@BuiltValue()
abstract class ApiDtoErrorsDatabaseHealthResponseDto
    implements
        Built<
          ApiDtoErrorsDatabaseHealthResponseDto,
          ApiDtoErrorsDatabaseHealthResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'isHealthy')
  bool get isHealthy;

  @BuiltValueField(wireName: r'connectivity')
  ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum get connectivity;
  // enum connectivityEnum {  connected,  disconnected,  };

  @BuiltValueField(wireName: r'functions')
  BuiltList<ApiDtoErrorsDatabaseFunctionHealthDto> get functions;

  @BuiltValueField(wireName: r'performance')
  ApiDtoErrorsDatabasePerformanceDto get performance;

  @BuiltValueField(wireName: r'lastChecked')
  DateTime get lastChecked;

  ApiDtoErrorsDatabaseHealthResponseDto._();

  factory ApiDtoErrorsDatabaseHealthResponseDto([
    void updates(ApiDtoErrorsDatabaseHealthResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsDatabaseHealthResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsDatabaseHealthResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsDatabaseHealthResponseDto> get serializer =>
      _$ApiDtoErrorsDatabaseHealthResponseDtoSerializer();
}

class _$ApiDtoErrorsDatabaseHealthResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsDatabaseHealthResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsDatabaseHealthResponseDto,
    _$ApiDtoErrorsDatabaseHealthResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsDatabaseHealthResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsDatabaseHealthResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'isHealthy';
    yield serializers.serialize(
      object.isHealthy,
      specifiedType: const FullType(bool),
    );
    yield r'connectivity';
    yield serializers.serialize(
      object.connectivity,
      specifiedType: const FullType(
        ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum,
      ),
    );
    yield r'functions';
    yield serializers.serialize(
      object.functions,
      specifiedType: const FullType(BuiltList, [
        FullType(ApiDtoErrorsDatabaseFunctionHealthDto),
      ]),
    );
    yield r'performance';
    yield serializers.serialize(
      object.performance,
      specifiedType: const FullType(ApiDtoErrorsDatabasePerformanceDto),
    );
    yield r'lastChecked';
    yield serializers.serialize(
      object.lastChecked,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsDatabaseHealthResponseDto object, {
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
    required ApiDtoErrorsDatabaseHealthResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'isHealthy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isHealthy = valueDes;
          break;
        case r'connectivity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum,
                    ),
                  )
                  as ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum;
          result.connectivity = valueDes;
          break;
        case r'functions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiDtoErrorsDatabaseFunctionHealthDto),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsDatabaseFunctionHealthDto>;
          result.functions.replace(valueDes);
          break;
        case r'performance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiDtoErrorsDatabasePerformanceDto,
                    ),
                  )
                  as ApiDtoErrorsDatabasePerformanceDto;
          result.performance.replace(valueDes);
          break;
        case r'lastChecked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.lastChecked = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsDatabaseHealthResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsDatabaseHealthResponseDtoBuilder();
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

class ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'connected')
  static const ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum connected =
      _$apiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum_connected;
  @BuiltValueEnumConst(wireName: r'disconnected')
  static const ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum
  disconnected =
      _$apiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum_disconnected;

  static Serializer<ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum>
  get serializer =>
      _$apiDtoErrorsDatabaseHealthResponseDtoConnectivityEnumSerializer;

  const ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum._(String name)
    : super(name);

  static BuiltSet<ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum>
  get values => _$apiDtoErrorsDatabaseHealthResponseDtoConnectivityEnumValues;
  static ApiDtoErrorsDatabaseHealthResponseDtoConnectivityEnum valueOf(
    String name,
  ) => _$apiDtoErrorsDatabaseHealthResponseDtoConnectivityEnumValueOf(name);
}
