//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_subject_dto.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_subject_in_force_page_dto.g.dart';

/// LocalePolicySubjectInForcePageDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [onDate] - The school-calendar date the versions were decided on
@BuiltValue()
abstract class LocalePolicySubjectInForcePageDto
    implements
        Built<
          LocalePolicySubjectInForcePageDto,
          LocalePolicySubjectInForcePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicySubjectDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  /// The school-calendar date the versions were decided on
  @BuiltValueField(wireName: r'on_date')
  String get onDate;

  LocalePolicySubjectInForcePageDto._();

  factory LocalePolicySubjectInForcePageDto([
    void updates(LocalePolicySubjectInForcePageDtoBuilder b),
  ]) = _$LocalePolicySubjectInForcePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySubjectInForcePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySubjectInForcePageDto> get serializer =>
      _$LocalePolicySubjectInForcePageDtoSerializer();
}

class _$LocalePolicySubjectInForcePageDtoSerializer
    implements PrimitiveSerializer<LocalePolicySubjectInForcePageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySubjectInForcePageDto,
    _$LocalePolicySubjectInForcePageDto,
  ];

  @override
  final String wireName = r'LocalePolicySubjectInForcePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySubjectInForcePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LocalePolicySubjectDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LocalePolicyPageMetaDto),
    );
    yield r'on_date';
    yield serializers.serialize(
      object.onDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicySubjectInForcePageDto object, {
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
    required LocalePolicySubjectInForcePageDtoBuilder result,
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
                      FullType(LocalePolicySubjectDto),
                    ]),
                  )
                  as BuiltList<LocalePolicySubjectDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LocalePolicyPageMetaDto),
                  )
                  as LocalePolicyPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'on_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.onDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicySubjectInForcePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySubjectInForcePageDtoBuilder();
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
