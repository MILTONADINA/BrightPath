//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_capture_lease_dto.g.dart';

/// NativeCaptureLeaseDto
///
/// Properties:
/// * [leaseId]
/// * [state] - unavailable: no approved lease length, scope or generation; the device refuses capture.
/// * [principalId]
/// * [tenantId]
/// * [schoolId]
/// * [generation]
/// * [issuedAt] - Server issue time.
/// * [expiresAt] - Server expiry; the device clock never extends it.
@BuiltValue()
abstract class NativeCaptureLeaseDto
    implements Built<NativeCaptureLeaseDto, NativeCaptureLeaseDtoBuilder> {
  @BuiltValueField(wireName: r'leaseId')
  String get leaseId;

  /// unavailable: no approved lease length, scope or generation; the device refuses capture.
  @BuiltValueField(wireName: r'state')
  NativeCaptureLeaseDtoStateEnum get state;
  // enum stateEnum {  active,  unavailable,  };

  @BuiltValueField(wireName: r'principalId')
  String get principalId;

  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  @BuiltValueField(wireName: r'schoolId')
  String? get schoolId;

  @BuiltValueField(wireName: r'generation')
  String? get generation;

  /// Server issue time.
  @BuiltValueField(wireName: r'issuedAt')
  DateTime get issuedAt;

  /// Server expiry; the device clock never extends it.
  @BuiltValueField(wireName: r'expiresAt')
  DateTime? get expiresAt;

  NativeCaptureLeaseDto._();

  factory NativeCaptureLeaseDto([
    void updates(NativeCaptureLeaseDtoBuilder b),
  ]) = _$NativeCaptureLeaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeCaptureLeaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeCaptureLeaseDto> get serializer =>
      _$NativeCaptureLeaseDtoSerializer();
}

class _$NativeCaptureLeaseDtoSerializer
    implements PrimitiveSerializer<NativeCaptureLeaseDto> {
  @override
  final Iterable<Type> types = const [
    NativeCaptureLeaseDto,
    _$NativeCaptureLeaseDto,
  ];

  @override
  final String wireName = r'NativeCaptureLeaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeCaptureLeaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'leaseId';
    yield serializers.serialize(
      object.leaseId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(NativeCaptureLeaseDtoStateEnum),
    );
    yield r'principalId';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'tenantId';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'schoolId';
    yield object.schoolId == null
        ? null
        : serializers.serialize(
            object.schoolId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'generation';
    yield object.generation == null
        ? null
        : serializers.serialize(
            object.generation,
            specifiedType: const FullType.nullable(String),
          );
    yield r'issuedAt';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expiresAt';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeCaptureLeaseDto object, {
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
    required NativeCaptureLeaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'leaseId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaseId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      NativeCaptureLeaseDtoStateEnum,
                    ),
                  )
                  as NativeCaptureLeaseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'principalId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        case r'schoolId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.schoolId = valueDes;
          break;
        case r'generation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.generation = valueDes;
          break;
        case r'issuedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issuedAt = valueDes;
          break;
        case r'expiresAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeCaptureLeaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeCaptureLeaseDtoBuilder();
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

class NativeCaptureLeaseDtoStateEnum extends EnumClass {
  /// unavailable: no approved lease length, scope or generation; the device refuses capture.
  @BuiltValueEnumConst(wireName: r'active')
  static const NativeCaptureLeaseDtoStateEnum active =
      _$nativeCaptureLeaseDtoStateEnum_active;

  /// unavailable: no approved lease length, scope or generation; the device refuses capture.
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const NativeCaptureLeaseDtoStateEnum unavailable =
      _$nativeCaptureLeaseDtoStateEnum_unavailable;

  static Serializer<NativeCaptureLeaseDtoStateEnum> get serializer =>
      _$nativeCaptureLeaseDtoStateEnumSerializer;

  const NativeCaptureLeaseDtoStateEnum._(String name) : super(name);

  static BuiltSet<NativeCaptureLeaseDtoStateEnum> get values =>
      _$nativeCaptureLeaseDtoStateEnumValues;
  static NativeCaptureLeaseDtoStateEnum valueOf(String name) =>
      _$nativeCaptureLeaseDtoStateEnumValueOf(name);
}
