//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_budget_device_dto.g.dart';

/// CohortProfilesBudgetDeviceDto
///
/// Properties:
/// * [model] - Exact device model
/// * [os] - Exact OS and version
/// * [ramMb]
/// * [storageGb]
/// * [browser] - Browser and version, or the native app build
@BuiltValue()
abstract class CohortProfilesBudgetDeviceDto
    implements
        Built<
          CohortProfilesBudgetDeviceDto,
          CohortProfilesBudgetDeviceDtoBuilder
        > {
  /// Exact device model
  @BuiltValueField(wireName: r'model')
  String? get model;

  /// Exact OS and version
  @BuiltValueField(wireName: r'os')
  String? get os;

  @BuiltValueField(wireName: r'ram_mb')
  num? get ramMb;

  @BuiltValueField(wireName: r'storage_gb')
  num? get storageGb;

  /// Browser and version, or the native app build
  @BuiltValueField(wireName: r'browser')
  String? get browser;

  CohortProfilesBudgetDeviceDto._();

  factory CohortProfilesBudgetDeviceDto([
    void updates(CohortProfilesBudgetDeviceDtoBuilder b),
  ]) = _$CohortProfilesBudgetDeviceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesBudgetDeviceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesBudgetDeviceDto> get serializer =>
      _$CohortProfilesBudgetDeviceDtoSerializer();
}

class _$CohortProfilesBudgetDeviceDtoSerializer
    implements PrimitiveSerializer<CohortProfilesBudgetDeviceDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesBudgetDeviceDto,
    _$CohortProfilesBudgetDeviceDto,
  ];

  @override
  final String wireName = r'CohortProfilesBudgetDeviceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesBudgetDeviceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.model != null) {
      yield r'model';
      yield serializers.serialize(
        object.model,
        specifiedType: const FullType(String),
      );
    }
    if (object.os != null) {
      yield r'os';
      yield serializers.serialize(
        object.os,
        specifiedType: const FullType(String),
      );
    }
    if (object.ramMb != null) {
      yield r'ram_mb';
      yield serializers.serialize(
        object.ramMb,
        specifiedType: const FullType(num),
      );
    }
    if (object.storageGb != null) {
      yield r'storage_gb';
      yield serializers.serialize(
        object.storageGb,
        specifiedType: const FullType(num),
      );
    }
    if (object.browser != null) {
      yield r'browser';
      yield serializers.serialize(
        object.browser,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesBudgetDeviceDto object, {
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
    required CohortProfilesBudgetDeviceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.model = valueDes;
          break;
        case r'os':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.os = valueDes;
          break;
        case r'ram_mb':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ramMb = valueDes;
          break;
        case r'storage_gb':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.storageGb = valueDes;
          break;
        case r'browser':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.browser = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesBudgetDeviceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesBudgetDeviceDtoBuilder();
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
