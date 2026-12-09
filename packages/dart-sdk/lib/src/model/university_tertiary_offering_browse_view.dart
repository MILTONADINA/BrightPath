//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_tertiary_offering_browse_row_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_offering_browse_view.g.dart';

/// UniversityTertiaryOfferingBrowseView
///
/// Properties:
/// * [state]
/// * [rows]
/// * [count]
/// * [nextCursor] - Absent on the last page
/// * [asOf]
/// * [policyVersion]
@BuiltValue()
abstract class UniversityTertiaryOfferingBrowseView
    implements
        Built<
          UniversityTertiaryOfferingBrowseView,
          UniversityTertiaryOfferingBrowseViewBuilder
        > {
  @BuiltValueField(wireName: r'state')
  UniversityTertiaryOfferingBrowseViewStateEnum get state;
  // enum stateEnum {  rows,  empty,  };

  @BuiltValueField(wireName: r'rows')
  BuiltList<UniversityTertiaryOfferingBrowseRowView> get rows;

  @BuiltValueField(wireName: r'count')
  int get count;

  /// Absent on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'as_of')
  DateTime get asOf;

  @BuiltValueField(wireName: r'policy_version')
  int get policyVersion;

  UniversityTertiaryOfferingBrowseView._();

  factory UniversityTertiaryOfferingBrowseView([
    void updates(UniversityTertiaryOfferingBrowseViewBuilder b),
  ]) = _$UniversityTertiaryOfferingBrowseView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryOfferingBrowseViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryOfferingBrowseView> get serializer =>
      _$UniversityTertiaryOfferingBrowseViewSerializer();
}

class _$UniversityTertiaryOfferingBrowseViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryOfferingBrowseView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryOfferingBrowseView,
    _$UniversityTertiaryOfferingBrowseView,
  ];

  @override
  final String wireName = r'UniversityTertiaryOfferingBrowseView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryOfferingBrowseView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        UniversityTertiaryOfferingBrowseViewStateEnum,
      ),
    );
    yield r'rows';
    yield serializers.serialize(
      object.rows,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityTertiaryOfferingBrowseRowView),
      ]),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(int),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType(String),
      );
    }
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryOfferingBrowseView object, {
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
    required UniversityTertiaryOfferingBrowseViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryOfferingBrowseViewStateEnum,
                    ),
                  )
                  as UniversityTertiaryOfferingBrowseViewStateEnum;
          result.state = valueDes;
          break;
        case r'rows':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityTertiaryOfferingBrowseRowView),
                    ]),
                  )
                  as BuiltList<UniversityTertiaryOfferingBrowseRowView>;
          result.rows.replace(valueDes);
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.count = valueDes;
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nextCursor = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.asOf = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.policyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryOfferingBrowseView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryOfferingBrowseViewBuilder();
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

class UniversityTertiaryOfferingBrowseViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'rows')
  static const UniversityTertiaryOfferingBrowseViewStateEnum rows =
      _$universityTertiaryOfferingBrowseViewStateEnum_rows;
  @BuiltValueEnumConst(wireName: r'empty')
  static const UniversityTertiaryOfferingBrowseViewStateEnum empty =
      _$universityTertiaryOfferingBrowseViewStateEnum_empty;

  static Serializer<UniversityTertiaryOfferingBrowseViewStateEnum>
  get serializer => _$universityTertiaryOfferingBrowseViewStateEnumSerializer;

  const UniversityTertiaryOfferingBrowseViewStateEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryOfferingBrowseViewStateEnum> get values =>
      _$universityTertiaryOfferingBrowseViewStateEnumValues;
  static UniversityTertiaryOfferingBrowseViewStateEnum valueOf(String name) =>
      _$universityTertiaryOfferingBrowseViewStateEnumValueOf(name);
}
