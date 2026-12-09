//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/release_operation_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_operations_page_dto.g.dart';

/// ReleaseOperationsPageDto
///
/// Properties:
/// * [profileId]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class ReleaseOperationsPageDto
    implements
        Built<ReleaseOperationsPageDto, ReleaseOperationsPageDtoBuilder> {
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  @BuiltValueField(wireName: r'data')
  BuiltList<ReleaseOperationRowDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  num? get nextCursor;

  ReleaseOperationsPageDto._();

  factory ReleaseOperationsPageDto([
    void updates(ReleaseOperationsPageDtoBuilder b),
  ]) = _$ReleaseOperationsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseOperationsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseOperationsPageDto> get serializer =>
      _$ReleaseOperationsPageDtoSerializer();
}

class _$ReleaseOperationsPageDtoSerializer
    implements PrimitiveSerializer<ReleaseOperationsPageDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseOperationsPageDto,
    _$ReleaseOperationsPageDto,
  ];

  @override
  final String wireName = r'ReleaseOperationsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseOperationsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ReleaseOperationRowDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseOperationsPageDto object, {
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
    required ReleaseOperationsPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ReleaseOperationRowDto),
                    ]),
                  )
                  as BuiltList<ReleaseOperationRowDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseOperationsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseOperationsPageDtoBuilder();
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
