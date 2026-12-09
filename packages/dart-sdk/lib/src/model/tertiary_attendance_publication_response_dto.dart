//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_publication_response_dto.g.dart';

/// TertiaryAttendancePublicationResponseDto
///
/// Properties:
/// * [batchId]
/// * [publicationVersion] - Null on replay
/// * [status]
/// * [supersededVersion] - Prior live version retained as superseded
/// * [replayed]
@BuiltValue()
abstract class TertiaryAttendancePublicationResponseDto
    implements
        Built<
          TertiaryAttendancePublicationResponseDto,
          TertiaryAttendancePublicationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'batch_id')
  String get batchId;

  /// Null on replay
  @BuiltValueField(wireName: r'publication_version')
  num? get publicationVersion;

  @BuiltValueField(wireName: r'status')
  TertiaryAttendancePublicationResponseDtoStatusEnum get status;
  // enum statusEnum {  published,  };

  /// Prior live version retained as superseded
  @BuiltValueField(wireName: r'superseded_version')
  num? get supersededVersion;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryAttendancePublicationResponseDto._();

  factory TertiaryAttendancePublicationResponseDto([
    void updates(TertiaryAttendancePublicationResponseDtoBuilder b),
  ]) = _$TertiaryAttendancePublicationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendancePublicationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendancePublicationResponseDto> get serializer =>
      _$TertiaryAttendancePublicationResponseDtoSerializer();
}

class _$TertiaryAttendancePublicationResponseDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendancePublicationResponseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendancePublicationResponseDto,
    _$TertiaryAttendancePublicationResponseDto,
  ];

  @override
  final String wireName = r'TertiaryAttendancePublicationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendancePublicationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'batch_id';
    yield serializers.serialize(
      object.batchId,
      specifiedType: const FullType(String),
    );
    yield r'publication_version';
    yield object.publicationVersion == null
        ? null
        : serializers.serialize(
            object.publicationVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TertiaryAttendancePublicationResponseDtoStatusEnum,
      ),
    );
    yield r'superseded_version';
    yield object.supersededVersion == null
        ? null
        : serializers.serialize(
            object.supersededVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendancePublicationResponseDto object, {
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
    required TertiaryAttendancePublicationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'batch_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.batchId = valueDes;
          break;
        case r'publication_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.publicationVersion = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendancePublicationResponseDtoStatusEnum,
                    ),
                  )
                  as TertiaryAttendancePublicationResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'superseded_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.supersededVersion = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendancePublicationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendancePublicationResponseDtoBuilder();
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

class TertiaryAttendancePublicationResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const TertiaryAttendancePublicationResponseDtoStatusEnum published =
      _$tertiaryAttendancePublicationResponseDtoStatusEnum_published;

  static Serializer<TertiaryAttendancePublicationResponseDtoStatusEnum>
  get serializer =>
      _$tertiaryAttendancePublicationResponseDtoStatusEnumSerializer;

  const TertiaryAttendancePublicationResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendancePublicationResponseDtoStatusEnum>
  get values => _$tertiaryAttendancePublicationResponseDtoStatusEnumValues;
  static TertiaryAttendancePublicationResponseDtoStatusEnum valueOf(
    String name,
  ) => _$tertiaryAttendancePublicationResponseDtoStatusEnumValueOf(name);
}
