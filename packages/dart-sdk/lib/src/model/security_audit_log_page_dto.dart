//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_audit_log_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_audit_log_page_dto.g.dart';

/// SecurityAuditLogPageDto
///
/// Properties:
/// * [data]
@BuiltValue()
abstract class SecurityAuditLogPageDto
    implements Built<SecurityAuditLogPageDto, SecurityAuditLogPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SecurityAuditLogRowDto> get data;

  SecurityAuditLogPageDto._();

  factory SecurityAuditLogPageDto([
    void updates(SecurityAuditLogPageDtoBuilder b),
  ]) = _$SecurityAuditLogPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityAuditLogPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityAuditLogPageDto> get serializer =>
      _$SecurityAuditLogPageDtoSerializer();
}

class _$SecurityAuditLogPageDtoSerializer
    implements PrimitiveSerializer<SecurityAuditLogPageDto> {
  @override
  final Iterable<Type> types = const [
    SecurityAuditLogPageDto,
    _$SecurityAuditLogPageDto,
  ];

  @override
  final String wireName = r'SecurityAuditLogPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityAuditLogPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityAuditLogRowDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityAuditLogPageDto object, {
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
    required SecurityAuditLogPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SecurityAuditLogRowDto),
                    ]),
                  )
                  as BuiltList<SecurityAuditLogRowDto>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityAuditLogPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityAuditLogPageDtoBuilder();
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
