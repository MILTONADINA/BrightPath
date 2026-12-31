//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_guardian_access_dto.g.dart';

/// LmsGuardianAccessDto
///
/// Properties:
/// * [projection]
/// * [decisionId]
@BuiltValue()
abstract class LmsGuardianAccessDto
    implements Built<LmsGuardianAccessDto, LmsGuardianAccessDtoBuilder> {
  @BuiltValueField(wireName: r'projection')
  String get projection;

  @BuiltValueField(wireName: r'decisionId')
  String get decisionId;

  LmsGuardianAccessDto._();

  factory LmsGuardianAccessDto([void updates(LmsGuardianAccessDtoBuilder b)]) =
      _$LmsGuardianAccessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGuardianAccessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGuardianAccessDto> get serializer =>
      _$LmsGuardianAccessDtoSerializer();
}

class _$LmsGuardianAccessDtoSerializer
    implements PrimitiveSerializer<LmsGuardianAccessDto> {
  @override
  final Iterable<Type> types = const [
    LmsGuardianAccessDto,
    _$LmsGuardianAccessDto
  ];

  @override
  final String wireName = r'LmsGuardianAccessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGuardianAccessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(String),
    );
    yield r'decisionId';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGuardianAccessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LmsGuardianAccessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'projection':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.projection = valueDes;
          break;
        case r'decisionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.decisionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGuardianAccessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGuardianAccessDtoBuilder();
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
