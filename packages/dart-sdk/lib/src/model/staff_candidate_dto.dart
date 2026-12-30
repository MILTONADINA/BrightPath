//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_candidate_dto.g.dart';

/// StaffCandidateDto
///
/// Properties:
/// * [userId]
/// * [displayName]
@BuiltValue()
abstract class StaffCandidateDto
    implements Built<StaffCandidateDto, StaffCandidateDtoBuilder> {
  @BuiltValueField(wireName: r'userId')
  String get userId;

  @BuiltValueField(wireName: r'displayName')
  String get displayName;

  StaffCandidateDto._();

  factory StaffCandidateDto([void updates(StaffCandidateDtoBuilder b)]) =
      _$StaffCandidateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffCandidateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffCandidateDto> get serializer =>
      _$StaffCandidateDtoSerializer();
}

class _$StaffCandidateDtoSerializer
    implements PrimitiveSerializer<StaffCandidateDto> {
  @override
  final Iterable<Type> types = const [StaffCandidateDto, _$StaffCandidateDto];

  @override
  final String wireName = r'StaffCandidateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffCandidateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'displayName';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffCandidateDto object, {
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
    required StaffCandidateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.userId = valueDes;
          break;
        case r'displayName':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffCandidateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffCandidateDtoBuilder();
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
