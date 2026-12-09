//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/assessment_policy_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_policy_version_page_dto.g.dart';

/// AssessmentPolicyVersionPageDto
///
/// Properties:
/// * [items]
/// * [hasMore]
/// * [nextCursor] - Version number of the last item; null on the last page
@BuiltValue()
abstract class AssessmentPolicyVersionPageDto
    implements
        Built<
          AssessmentPolicyVersionPageDto,
          AssessmentPolicyVersionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AssessmentPolicyVersionDto> get items;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  /// Version number of the last item; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AssessmentPolicyVersionPageDto._();

  factory AssessmentPolicyVersionPageDto([
    void updates(AssessmentPolicyVersionPageDtoBuilder b),
  ]) = _$AssessmentPolicyVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentPolicyVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentPolicyVersionPageDto> get serializer =>
      _$AssessmentPolicyVersionPageDtoSerializer();
}

class _$AssessmentPolicyVersionPageDtoSerializer
    implements PrimitiveSerializer<AssessmentPolicyVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentPolicyVersionPageDto,
    _$AssessmentPolicyVersionPageDto,
  ];

  @override
  final String wireName = r'AssessmentPolicyVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentPolicyVersionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AssessmentPolicyVersionDto),
      ]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentPolicyVersionPageDto object, {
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
    required AssessmentPolicyVersionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssessmentPolicyVersionDto),
                    ]),
                  )
                  as BuiltList<AssessmentPolicyVersionDto>;
          result.items.replace(valueDes);
          break;
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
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
  AssessmentPolicyVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentPolicyVersionPageDtoBuilder();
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
