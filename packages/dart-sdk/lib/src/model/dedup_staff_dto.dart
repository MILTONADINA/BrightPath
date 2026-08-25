//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dedup_staff_dto.g.dart';

/// DedupStaffDto
///
/// Properties:
/// * [email] - Email (case-insensitive) natural key
/// * [externalSystemId] - External system id (no backing column — ignored)
/// * [tenantId] - Ignored — tenant resolved from JWT
@BuiltValue()
abstract class DedupStaffDto
    implements Built<DedupStaffDto, DedupStaffDtoBuilder> {
  /// Email (case-insensitive) natural key
  @BuiltValueField(wireName: r'email')
  String get email;

  /// External system id (no backing column — ignored)
  @BuiltValueField(wireName: r'externalSystemId')
  String? get externalSystemId;

  /// Ignored — tenant resolved from JWT
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  DedupStaffDto._();

  factory DedupStaffDto([void updates(DedupStaffDtoBuilder b)]) =
      _$DedupStaffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DedupStaffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DedupStaffDto> get serializer =>
      _$DedupStaffDtoSerializer();
}

class _$DedupStaffDtoSerializer implements PrimitiveSerializer<DedupStaffDto> {
  @override
  final Iterable<Type> types = const [DedupStaffDto, _$DedupStaffDto];

  @override
  final String wireName = r'DedupStaffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DedupStaffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    if (object.externalSystemId != null) {
      yield r'externalSystemId';
      yield serializers.serialize(
        object.externalSystemId,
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
    DedupStaffDto object, {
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
    required DedupStaffDtoBuilder result,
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
        case r'externalSystemId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalSystemId = valueDes;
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
  DedupStaffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DedupStaffDtoBuilder();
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
