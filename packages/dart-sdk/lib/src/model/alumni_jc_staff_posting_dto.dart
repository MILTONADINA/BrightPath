//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_staff_posting_dto.g.dart';

/// AlumniJcStaffPostingDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [title]
/// * [company]
/// * [moderationState]
/// * [destinationResult]
/// * [expiresAt]
/// * [version]
@BuiltValue()
abstract class AlumniJcStaffPostingDto
    implements Built<AlumniJcStaffPostingDto, AlumniJcStaffPostingDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'company')
  String get company;

  @BuiltValueField(wireName: r'moderation_state')
  String get moderationState;

  @BuiltValueField(wireName: r'destination_result')
  String get destinationResult;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniJcStaffPostingDto._();

  factory AlumniJcStaffPostingDto([
    void updates(AlumniJcStaffPostingDtoBuilder b),
  ]) = _$AlumniJcStaffPostingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcStaffPostingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcStaffPostingDto> get serializer =>
      _$AlumniJcStaffPostingDtoSerializer();
}

class _$AlumniJcStaffPostingDtoSerializer
    implements PrimitiveSerializer<AlumniJcStaffPostingDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcStaffPostingDto,
    _$AlumniJcStaffPostingDto,
  ];

  @override
  final String wireName = r'AlumniJcStaffPostingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcStaffPostingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'company';
    yield serializers.serialize(
      object.company,
      specifiedType: const FullType(String),
    );
    yield r'moderation_state';
    yield serializers.serialize(
      object.moderationState,
      specifiedType: const FullType(String),
    );
    yield r'destination_result';
    yield serializers.serialize(
      object.destinationResult,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcStaffPostingDto object, {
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
    required AlumniJcStaffPostingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'company':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.company = valueDes;
          break;
        case r'moderation_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.moderationState = valueDes;
          break;
        case r'destination_result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationResult = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcStaffPostingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcStaffPostingDtoBuilder();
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
