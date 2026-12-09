//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_safeguarding_status_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_safeguarding_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_mine_page_dto.g.dart';

/// EmploymentSafeguardingMinePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class EmploymentSafeguardingMinePageDto
    implements
        Built<
          EmploymentSafeguardingMinePageDto,
          EmploymentSafeguardingMinePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<EmploymentSafeguardingStatusDto> get data;

  @BuiltValueField(wireName: r'meta')
  EmploymentSafeguardingPageMetaDto get meta;

  EmploymentSafeguardingMinePageDto._();

  factory EmploymentSafeguardingMinePageDto([
    void updates(EmploymentSafeguardingMinePageDtoBuilder b),
  ]) = _$EmploymentSafeguardingMinePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentSafeguardingMinePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingMinePageDto> get serializer =>
      _$EmploymentSafeguardingMinePageDtoSerializer();
}

class _$EmploymentSafeguardingMinePageDtoSerializer
    implements PrimitiveSerializer<EmploymentSafeguardingMinePageDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingMinePageDto,
    _$EmploymentSafeguardingMinePageDto,
  ];

  @override
  final String wireName = r'EmploymentSafeguardingMinePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingMinePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(EmploymentSafeguardingStatusDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(EmploymentSafeguardingPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentSafeguardingMinePageDto object, {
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
    required EmploymentSafeguardingMinePageDtoBuilder result,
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
                      FullType(EmploymentSafeguardingStatusDto),
                    ]),
                  )
                  as BuiltList<EmploymentSafeguardingStatusDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentSafeguardingPageMetaDto,
                    ),
                  )
                  as EmploymentSafeguardingPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentSafeguardingMinePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingMinePageDtoBuilder();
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
