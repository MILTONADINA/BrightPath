//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_companion_dto.g.dart';

/// GuardianCompanionDto
///
/// Properties:
/// * [caseId]
/// * [expectedVersion]
@BuiltValue()
abstract class GuardianCompanionDto
    implements Built<GuardianCompanionDto, GuardianCompanionDtoBuilder> {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  GuardianCompanionDto._();

  factory GuardianCompanionDto([void updates(GuardianCompanionDtoBuilder b)]) =
      _$GuardianCompanionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianCompanionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianCompanionDto> get serializer =>
      _$GuardianCompanionDtoSerializer();
}

class _$GuardianCompanionDtoSerializer
    implements PrimitiveSerializer<GuardianCompanionDto> {
  @override
  final Iterable<Type> types = const [
    GuardianCompanionDto,
    _$GuardianCompanionDto
  ];

  @override
  final String wireName = r'GuardianCompanionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianCompanionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianCompanionDto object, {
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
    required GuardianCompanionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'case_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.caseId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardianCompanionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianCompanionDtoBuilder();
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
