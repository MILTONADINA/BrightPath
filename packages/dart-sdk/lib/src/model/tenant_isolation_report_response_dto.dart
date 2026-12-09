//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenant_isolation_report_consistency_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_isolation_report_response_dto.g.dart';

/// TenantIsolationReportResponseDto
///
/// Properties:
/// * [projection]
/// * [version]
/// * [ruleVersion]
/// * [consistency]
/// * [cohort] - Plain statement of the authorized cohort
/// * [result] - MINIMUM_AGGREGATE (per-school counts) or NETWORK (attributed rows, per-school and per-currency totals)
/// * [meta]
@BuiltValue()
abstract class TenantIsolationReportResponseDto
    implements
        Built<
          TenantIsolationReportResponseDto,
          TenantIsolationReportResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'projection')
  String get projection;

  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'rule_version')
  String get ruleVersion;

  @BuiltValueField(wireName: r'consistency')
  TenantIsolationReportConsistencyDto get consistency;

  /// Plain statement of the authorized cohort
  @BuiltValueField(wireName: r'cohort')
  String get cohort;

  /// MINIMUM_AGGREGATE (per-school counts) or NETWORK (attributed rows, per-school and per-currency totals)
  @BuiltValueField(wireName: r'result')
  BuiltMap<String, JsonObject?> get result;

  @BuiltValueField(wireName: r'meta')
  BuiltMap<String, JsonObject?> get meta;

  TenantIsolationReportResponseDto._();

  factory TenantIsolationReportResponseDto([
    void updates(TenantIsolationReportResponseDtoBuilder b),
  ]) = _$TenantIsolationReportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantIsolationReportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantIsolationReportResponseDto> get serializer =>
      _$TenantIsolationReportResponseDtoSerializer();
}

class _$TenantIsolationReportResponseDtoSerializer
    implements PrimitiveSerializer<TenantIsolationReportResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenantIsolationReportResponseDto,
    _$TenantIsolationReportResponseDto,
  ];

  @override
  final String wireName = r'TenantIsolationReportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantIsolationReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'rule_version';
    yield serializers.serialize(
      object.ruleVersion,
      specifiedType: const FullType(String),
    );
    yield r'consistency';
    yield serializers.serialize(
      object.consistency,
      specifiedType: const FullType(TenantIsolationReportConsistencyDto),
    );
    yield r'cohort';
    yield serializers.serialize(
      object.cohort,
      specifiedType: const FullType(String),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantIsolationReportResponseDto object, {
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
    required TenantIsolationReportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projection = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        case r'rule_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleVersion = valueDes;
          break;
        case r'consistency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenantIsolationReportConsistencyDto,
                    ),
                  )
                  as TenantIsolationReportConsistencyDto;
          result.consistency.replace(valueDes);
          break;
        case r'cohort':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohort = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.result.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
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
  TenantIsolationReportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantIsolationReportResponseDtoBuilder();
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
