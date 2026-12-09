//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dedup_guardian_dto.g.dart';

/// DedupGuardianDto
///
/// Properties:
/// * [email] - Email (case-insensitive) natural key
/// * [phone] - Phone (normalized) natural key
/// * [tenantId] - Ignored — tenant resolved from JWT
@BuiltValue()
abstract class DedupGuardianDto
    implements Built<DedupGuardianDto, DedupGuardianDtoBuilder> {
  /// Email (case-insensitive) natural key
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// Phone (normalized) natural key
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Ignored — tenant resolved from JWT
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  DedupGuardianDto._();

  factory DedupGuardianDto([void updates(DedupGuardianDtoBuilder b)]) =
      _$DedupGuardianDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DedupGuardianDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DedupGuardianDto> get serializer =>
      _$DedupGuardianDtoSerializer();
}

class _$DedupGuardianDtoSerializer
    implements PrimitiveSerializer<DedupGuardianDto> {
  @override
  final Iterable<Type> types = const [DedupGuardianDto, _$DedupGuardianDto];

  @override
  final String wireName = r'DedupGuardianDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DedupGuardianDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenantId';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DedupGuardianDto object, {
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
    required DedupGuardianDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DedupGuardianDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DedupGuardianDtoBuilder();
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
