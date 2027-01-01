//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_companion_view_dto.g.dart';

/// GuardianCompanionViewDto
///
/// Properties:
/// * [caseId]
/// * [version]
/// * [guardian]
@BuiltValue()
abstract class GuardianCompanionViewDto
    implements
        Built<GuardianCompanionViewDto, GuardianCompanionViewDtoBuilder> {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'guardian')
  String get guardian;

  GuardianCompanionViewDto._();

  factory GuardianCompanionViewDto(
          [void updates(GuardianCompanionViewDtoBuilder b)]) =
      _$GuardianCompanionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianCompanionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianCompanionViewDto> get serializer =>
      _$GuardianCompanionViewDtoSerializer();
}

class _$GuardianCompanionViewDtoSerializer
    implements PrimitiveSerializer<GuardianCompanionViewDto> {
  @override
  final Iterable<Type> types = const [
    GuardianCompanionViewDto,
    _$GuardianCompanionViewDto
  ];

  @override
  final String wireName = r'GuardianCompanionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianCompanionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'guardian';
    yield serializers.serialize(
      object.guardian,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianCompanionViewDto object, {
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
    required GuardianCompanionViewDtoBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'guardian':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.guardian = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardianCompanionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianCompanionViewDtoBuilder();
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
