//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'integrations_connection_test_result_dto.g.dart';

/// IntegrationsConnectionTestResultDto
///
/// Properties:
/// * [success]
/// * [message]
/// * [error]
/// * [providerStatus] - A test pass is never production ENABLED (FR-021)
@BuiltValue()
abstract class IntegrationsConnectionTestResultDto
    implements
        Built<
          IntegrationsConnectionTestResultDto,
          IntegrationsConnectionTestResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'error')
  String? get error;

  /// A test pass is never production ENABLED (FR-021)
  @BuiltValueField(wireName: r'provider_status')
  IntegrationsConnectionTestResultDtoProviderStatusEnum? get providerStatus;
  // enum providerStatusEnum {  SANDBOX,  LIVE_PENDING_RELEASE,  };

  IntegrationsConnectionTestResultDto._();

  factory IntegrationsConnectionTestResultDto([
    void updates(IntegrationsConnectionTestResultDtoBuilder b),
  ]) = _$IntegrationsConnectionTestResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IntegrationsConnectionTestResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IntegrationsConnectionTestResultDto> get serializer =>
      _$IntegrationsConnectionTestResultDtoSerializer();
}

class _$IntegrationsConnectionTestResultDtoSerializer
    implements PrimitiveSerializer<IntegrationsConnectionTestResultDto> {
  @override
  final Iterable<Type> types = const [
    IntegrationsConnectionTestResultDto,
    _$IntegrationsConnectionTestResultDto,
  ];

  @override
  final String wireName = r'IntegrationsConnectionTestResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IntegrationsConnectionTestResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.error != null) {
      yield r'error';
      yield serializers.serialize(
        object.error,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.providerStatus != null) {
      yield r'provider_status';
      yield serializers.serialize(
        object.providerStatus,
        specifiedType: const FullType.nullable(
          IntegrationsConnectionTestResultDtoProviderStatusEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IntegrationsConnectionTestResultDto object, {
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
    required IntegrationsConnectionTestResultDtoBuilder result,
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
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.message = valueDes;
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.error = valueDes;
          break;
        case r'provider_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      IntegrationsConnectionTestResultDtoProviderStatusEnum,
                    ),
                  )
                  as IntegrationsConnectionTestResultDtoProviderStatusEnum?;
          if (valueDes == null) continue;
          result.providerStatus = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IntegrationsConnectionTestResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IntegrationsConnectionTestResultDtoBuilder();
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

class IntegrationsConnectionTestResultDtoProviderStatusEnum extends EnumClass {
  /// A test pass is never production ENABLED (FR-021)
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const IntegrationsConnectionTestResultDtoProviderStatusEnum SANDBOX =
      _$integrationsConnectionTestResultDtoProviderStatusEnum_SANDBOX;

  /// A test pass is never production ENABLED (FR-021)
  @BuiltValueEnumConst(wireName: r'LIVE_PENDING_RELEASE')
  static const IntegrationsConnectionTestResultDtoProviderStatusEnum
  LIVE_PENDING_RELEASE =
      _$integrationsConnectionTestResultDtoProviderStatusEnum_LIVE_PENDING_RELEASE;

  static Serializer<IntegrationsConnectionTestResultDtoProviderStatusEnum>
  get serializer =>
      _$integrationsConnectionTestResultDtoProviderStatusEnumSerializer;

  const IntegrationsConnectionTestResultDtoProviderStatusEnum._(String name)
    : super(name);

  static BuiltSet<IntegrationsConnectionTestResultDtoProviderStatusEnum>
  get values => _$integrationsConnectionTestResultDtoProviderStatusEnumValues;
  static IntegrationsConnectionTestResultDtoProviderStatusEnum valueOf(
    String name,
  ) => _$integrationsConnectionTestResultDtoProviderStatusEnumValueOf(name);
}
